-- Encirco · Bookings: the owner can edit a booking (new time, or the guest's name, email and phone).
--
-- enc_bookings.moved_by: 'guest' or 'owner', set whenever a booking's time changes.
-- enc_booking_after(…, 'moved'): the owner is only emailed when the guest moved it; the guest
--   is always emailed the new time.
-- enc_booking_reschedule (guest, by token): now records moved_by = 'guest'.
-- enc_booking_owner_edit(id, start, name, email, phone): owner only. A new time must be one of the
--   open times for that event type (same check as the guest's reschedule, skipping this booking).
--   Moving it updates or recreates the Meet/Zoom meeting through enc_booking_dispatch.

alter table public.enc_bookings add column if not exists moved_by text check (moved_by in ('guest', 'owner'));

create or replace function public.enc_booking_after(p_id uuid, p_event text)
returns void language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings; owner_mail text;
begin
  select * into b from public.enc_bookings where id = p_id; if b.id is null then return; end if;
  owner_mail := public.enc_booking_doc(b)->>'owner_email';
  if p_event = 'created' then
    perform public.enc_booking_mail(b, case when b.status = 'pending' then 'requested' else 'confirmed' end, b.email);
    perform public.enc_booking_mail(b, case when b.status = 'pending' then 'owner_request' else 'owner_new' end, owner_mail);
  elsif p_event = 'moved' then
    if coalesce(b.moved_by, 'guest') = 'guest' then perform public.enc_booking_mail(b, 'owner_moved', owner_mail); end if;
    perform public.enc_booking_mail(b, 'moved', b.email);
  end if;
end $$;

create or replace function public.enc_booking_reschedule(p_token text, p_start timestamptz)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings; pg public.enc_booking_pages; free jsonb; d text;
begin
  select * into b from public.enc_bookings where token = p_token and length(p_token) >= 20;
  if b.id is null then raise exception 'Booking not found.'; end if;
  if b.status = 'cancelled' then raise exception 'This booking was cancelled.'; end if;
  if b.start_at <= now() then raise exception 'This booking has already started.'; end if;
  if b.event_type_id is null then raise exception 'This booking can’t be moved. Book a new time instead.'; end if;
  select * into pg from public.enc_booking_pages where owner_id = b.owner_id;
  perform pg_advisory_xact_lock(hashtext('enc-booking-' || b.owner_id::text));
  d := to_char(p_start at time zone pg.tz, 'YYYY-MM-DD');
  free := public.enc_booking_free(b.event_type_id, (p_start at time zone pg.tz)::date, (p_start at time zone pg.tz)::date, b.id);
  if not coalesce(free->d, '[]') ? to_char(p_start at time zone pg.tz, 'HH24:MI') then raise exception 'That time was just taken. Pick another time.'; end if;
  update public.enc_bookings set start_at = p_start, end_at = p_start + make_interval(mins => b.duration_min), moved_by = 'guest', seen_at = null, updated_at = now() where id = b.id returning * into b;
  perform public.enc_booking_dispatch(b, 'moved');
  return jsonb_build_object('ok', true, 'token', b.token);
end $$;

create or replace function public.enc_booking_owner_edit(p_id uuid, p_start timestamptz default null, p_name text default null, p_email text default null, p_phone text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings; pg public.enc_booking_pages; free jsonb; d text; moved boolean;
begin
  select * into b from public.enc_bookings where id = p_id and owner_id = (select auth.uid());
  if b.id is null then raise exception 'Booking not found.'; end if;
  if b.status = 'cancelled' then raise exception 'This booking was cancelled.'; end if;
  if p_name is not null and length(trim(p_name)) = 0 then raise exception 'Add their name.'; end if;
  if p_email is not null and trim(p_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Check their email address.'; end if;
  moved := p_start is not null and p_start <> b.start_at;
  if moved then
    if p_start <= now() then raise exception 'Pick a time that hasn’t passed.'; end if;
    if b.event_type_id is null then raise exception 'This booking can’t be moved.'; end if;
    select * into pg from public.enc_booking_pages where owner_id = b.owner_id;
    perform pg_advisory_xact_lock(hashtext('enc-booking-' || b.owner_id::text));
    d := to_char(p_start at time zone pg.tz, 'YYYY-MM-DD');
    free := public.enc_booking_free(b.event_type_id, (p_start at time zone pg.tz)::date, (p_start at time zone pg.tz)::date, b.id);
    if not coalesce(free->d, '[]') ? to_char(p_start at time zone pg.tz, 'HH24:MI') then raise exception 'That time isn’t open. Pick another time.'; end if;
  end if;
  update public.enc_bookings set
      name = coalesce(left(trim(p_name), 120), name),
      email = coalesce(lower(left(trim(p_email), 200)), email),
      phone = case when p_phone is null then phone else nullif(left(trim(p_phone), 30), '') end,
      start_at = case when moved then p_start else start_at end,
      end_at = case when moved then p_start + make_interval(mins => b.duration_min) else end_at end,
      moved_by = case when moved then 'owner' else moved_by end,
      seen_at = now(), updated_at = now()
    where id = b.id returning * into b;
  if moved then perform public.enc_booking_dispatch(b, 'moved'); end if;
  return jsonb_build_object('ok', true, 'moved', moved);
end $$;
revoke all on function public.enc_booking_owner_edit(uuid, timestamptz, text, text, text) from public, anon;
grant execute on function public.enc_booking_owner_edit(uuid, timestamptz, text, text, text) to authenticated;

-- Open times for moving one of the owner's bookings (its event type, skipping the booking itself).
create or replace function public.enc_booking_owner_times(p_id uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare b public.enc_bookings;
begin
  select * into b from public.enc_bookings where id = p_id and owner_id = (select auth.uid());
  if b.id is null or b.event_type_id is null then return '{}'::jsonb; end if;
  if p_to < p_from or p_to - p_from > 62 then raise exception 'Pick a shorter range.'; end if;
  return public.enc_booking_free(b.event_type_id, p_from, p_to, b.id);
end $$;
revoke all on function public.enc_booking_owner_times(uuid, date, date) from public, anon;
grant execute on function public.enc_booking_owner_times(uuid, date, date) to authenticated;
