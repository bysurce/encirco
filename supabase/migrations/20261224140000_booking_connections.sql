-- Google Meet (Google Calendar) and Zoom connections for Bookings.
-- The owner connects once (OAuth, edge function enc-connect). After that every booking gets its own Meet or Zoom link,
-- Google bookings land in their calendar, and busy times in Google Calendar are taken off the booking page.
-- Tokens sit in enc_cal_tokens, which no client can read; the app sees only enc_my_connections().

create table if not exists public.enc_cal_tokens (
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google','zoom')),
  account_email text,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  scope text,
  connected_at timestamptz not null default now(),
  synced_at timestamptz,
  error text,
  primary key (owner_id, provider)
);
alter table public.enc_cal_tokens enable row level security;
revoke all on public.enc_cal_tokens from anon, authenticated;

-- Busy times copied from the owner's Google Calendar (next 60 days), refreshed every 15 minutes.
create table if not exists public.enc_cal_busy (
  owner_id uuid not null references auth.users(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null
);
create index if not exists enc_cal_busy_owner on public.enc_cal_busy (owner_id, start_at);
alter table public.enc_cal_busy enable row level security;
revoke all on public.enc_cal_busy from anon, authenticated;

create or replace function public.enc_my_connections() returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('provider', provider, 'email', account_email, 'connected_at', connected_at, 'synced_at', synced_at, 'error', error)), '[]')
  from public.enc_cal_tokens where owner_id = (select auth.uid())
$$;
revoke all on function public.enc_my_connections() from public, anon;
grant execute on function public.enc_my_connections() to authenticated;

-- Calls the enc-connect edge function (create, move or cancel a meeting; sync busy times).
create or replace function public.enc_connect_post(payload jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/enc-connect', body := payload,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 15000);
  exception when others then raise warning 'enc-connect post failed: %', sqlerrm; end;
end $$;
revoke all on function public.enc_connect_post(jsonb) from public, anon, authenticated;

-- Does this booking need a meeting made for it? (Meet or Zoom, no fixed link on the event type, and connected.)
create or replace function public.enc_booking_needs_meeting(b public.enc_bookings) returns text language sql stable security definer set search_path to '' as $$
  select case when b.location->>'kind' in ('meet','zoom') and coalesce(b.location->>'link', '') = ''
    and exists (select 1 from public.enc_cal_tokens t where t.owner_id = b.owner_id and t.provider = case b.location->>'kind' when 'meet' then 'google' else 'zoom' end and t.refresh_token is not null)
    then case b.location->>'kind' when 'meet' then 'google' else 'zoom' end end
$$;
revoke all on function public.enc_booking_needs_meeting(public.enc_bookings) from public, anon, authenticated;

-- The edge function sends the emails once the meeting link exists.
create or replace function public.enc_booking_after(p_id uuid, p_event text) returns void language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings; owner_mail text;
begin
  select * into b from public.enc_bookings where id = p_id; if b.id is null then return; end if;
  owner_mail := public.enc_booking_doc(b)->>'owner_email';
  if p_event = 'created' then
    perform public.enc_booking_mail(b, case when b.status = 'pending' then 'requested' else 'confirmed' end, b.email);
    perform public.enc_booking_mail(b, case when b.status = 'pending' then 'owner_request' else 'owner_new' end, owner_mail);
  elsif p_event = 'moved' then
    perform public.enc_booking_mail(b, 'owner_moved', owner_mail);
    perform public.enc_booking_mail(b, 'moved', b.email);
  end if;
end $$;
revoke all on function public.enc_booking_after(uuid, text) from public, anon, authenticated;
grant execute on function public.enc_booking_after(uuid, text) to service_role;

-- Free times also skip busy times from Google Calendar.
create or replace function public.enc_booking_free(p_event uuid, p_from date, p_to date, p_skip uuid default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare e public.enc_event_types; pg public.enc_booking_pages; d date; h jsonb; rng jsonb; t time; tend time; st timestamptz; en timestamptz;
  step int; out jsonb := '{}'; day_slots jsonb; lim_from date; lim_to date; taken int; dow int;
begin
  select * into e from public.enc_event_types where id = p_event;
  if e.id is null then return '{}'; end if;
  select * into pg from public.enc_booking_pages where owner_id = e.owner_id;
  if pg.owner_id is null then return '{}'; end if;
  step := case when e.duration_min <= 15 then 15 else 30 end;
  lim_from := greatest(p_from, (now() at time zone pg.tz)::date);
  lim_to := least(p_to, (now() at time zone pg.tz)::date + pg.horizon_days, p_from + 62);
  d := lim_from;
  while d <= lim_to loop
    dow := extract(isodow from d)::int;
    select x into h from jsonb_array_elements(pg.hours) x where (x->>'d')::int = dow limit 1;
    if h is not null and coalesce((h->>'on')::boolean, false)
       and not (pg.block_holidays and exists (select 1 from public.enc_public_holidays ph where ph.day = d)) then
      select count(*) into taken from public.enc_bookings b where b.owner_id = e.owner_id and b.status <> 'cancelled'
        and (b.start_at at time zone pg.tz)::date = d and b.id is distinct from p_skip;
      if pg.daily_limit = 0 or taken < pg.daily_limit then
        day_slots := '[]';
        for rng in select * from jsonb_array_elements(coalesce(h->'r', '[]')) loop
          t := (rng->>0)::time; tend := (rng->>1)::time;
          while t + make_interval(mins => e.duration_min) <= tend and t + make_interval(mins => e.duration_min) > t loop
            st := (d + t) at time zone pg.tz; en := st + make_interval(mins => e.duration_min);
            if st >= now() + make_interval(mins => pg.min_notice_min)
               and not exists (select 1 from public.enc_bookings b where b.owner_id = e.owner_id and b.status <> 'cancelled' and b.id is distinct from p_skip
                 and b.start_at < en + make_interval(mins => pg.buffer_min) and b.end_at + make_interval(mins => pg.buffer_min) > st)
               and not exists (select 1 from public.enc_cal_busy c where c.owner_id = e.owner_id
                 and c.start_at < en + make_interval(mins => pg.buffer_min) and c.end_at + make_interval(mins => pg.buffer_min) > st
                 and not exists (select 1 from public.enc_bookings b2 where b2.owner_id = e.owner_id and b2.id = p_skip and b2.start_at = c.start_at and b2.end_at = c.end_at)) then
              day_slots := day_slots || to_jsonb(to_char(t, 'HH24:MI'));
            end if;
            t := t + make_interval(mins => step);
          end loop;
        end loop;
        if jsonb_array_length(day_slots) > 0 then out := out || jsonb_build_object(to_char(d, 'YYYY-MM-DD'), day_slots); end if;
      end if;
    end if;
    h := null; d := d + 1;
  end loop;
  return out;
end $$;
revoke all on function public.enc_booking_free(uuid, date, date, uuid) from public, anon, authenticated;

-- Booking flows hand the meeting to enc-connect when one is needed; it emails after the link exists.
create or replace function public.enc_booking_dispatch(b public.enc_bookings, p_event text) returns void language plpgsql security definer set search_path to '' as $$
declare prov text := public.enc_booking_needs_meeting(b);
begin
  if p_event = 'cancelled' then
    if b.location ? 'meeting_id' then perform public.enc_connect_post(jsonb_build_object('action', 'cancel', 'booking_id', b.id)); end if;
    return;
  end if;
  if prov is not null or (p_event = 'moved' and b.location ? 'meeting_id') then
    perform public.enc_connect_post(jsonb_build_object('action', case when p_event = 'moved' then 'move' else 'create' end, 'booking_id', b.id));
  else
    perform public.enc_booking_after(b.id, p_event);
  end if;
end $$;
revoke all on function public.enc_booking_dispatch(public.enc_bookings, text) from public, anon, authenticated;

create or replace function public.enc_booking_create(p_slug text, p_event text, p_start timestamptz, p_name text, p_email text,
  p_phone text default null, p_notes text default null, p_guests jsonb default '[]', p_location text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare pg public.enc_booking_pages; e public.enc_event_types; b public.enc_bookings; free jsonb; d text; loc jsonb; guests jsonb; owner_mail text;
begin
  select * into pg from public.enc_booking_pages where slug = lower(p_slug);
  if pg.owner_id is null then raise exception 'This booking page doesn’t exist.'; end if;
  select * into e from public.enc_event_types where owner_id = pg.owner_id and slug = lower(p_event);
  if e.id is null then raise exception 'This booking link doesn’t exist any more.'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Add your name.'; end if;
  if lower(trim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Check your email address.'; end if;
  if (select count(*) from public.enc_bookings x where lower(x.email) = lower(trim(p_email)) and x.created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.enc_bookings x where x.owner_id = pg.owner_id and x.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many bookings at once. Try again later.';
  end if;
  perform pg_advisory_xact_lock(hashtext('enc-booking-' || pg.owner_id::text));
  d := to_char(p_start at time zone pg.tz, 'YYYY-MM-DD');
  free := public.enc_booking_free(e.id, (p_start at time zone pg.tz)::date, (p_start at time zone pg.tz)::date);
  if not coalesce(free->d, '[]') ? to_char(p_start at time zone pg.tz, 'HH24:MI') then
    raise exception 'That time was just taken. Pick another time.';
  end if;
  select l into loc from jsonb_array_elements(e.locations) l where l->>'kind' = coalesce(p_location, l->>'kind') limit 1;
  if loc is null then select l into loc from jsonb_array_elements(e.locations) l limit 1; end if;
  select coalesce(jsonb_agg(lower(trim(g))), '[]') into guests from (select g from jsonb_array_elements_text(coalesce(p_guests, '[]')) g
    where lower(trim(g)) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' limit 10) s;
  insert into public.enc_bookings (owner_id, event_type_id, title, duration_min, start_at, end_at, name, email, phone, notes, guests, location, price, status, pay_status)
  values (pg.owner_id, e.id, e.title, e.duration_min, p_start, p_start + make_interval(mins => e.duration_min), left(trim(p_name), 120), lower(trim(p_email)),
    left(nullif(trim(p_phone), ''), 40), left(nullif(trim(p_notes), ''), 2000), guests, coalesce(loc, '{}'), e.price,
    case when pg.confirm_manual then 'pending' else 'confirmed' end,
    case when pg.take_payment and e.price > 0 then 'waiting' else 'none' end)
  returning * into b;
  perform public.enc_booking_dispatch(b, 'created');
  return jsonb_build_object('token', b.token);
end $$;

create or replace function public.enc_booking_reschedule(p_token text, p_start timestamptz) returns jsonb
language plpgsql security definer set search_path to '' as $$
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
  update public.enc_bookings set start_at = p_start, end_at = p_start + make_interval(mins => b.duration_min), seen_at = null, updated_at = now() where id = b.id returning * into b;
  perform public.enc_booking_dispatch(b, 'moved');
  return jsonb_build_object('ok', true, 'token', b.token);
end $$;

create or replace function public.enc_booking_cancel(p_token text, p_reason text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings;
begin
  select * into b from public.enc_bookings where token = p_token and length(p_token) >= 20;
  if b.id is null then raise exception 'Booking not found.'; end if;
  if b.status = 'cancelled' then return jsonb_build_object('ok', true); end if;
  if b.start_at <= now() then raise exception 'This booking has already started.'; end if;
  update public.enc_bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'guest', cancel_reason = left(nullif(trim(p_reason), ''), 500), updated_at = now()
  where id = b.id returning * into b;
  perform public.enc_booking_mail(b, 'owner_cancelled', public.enc_booking_doc(b)->>'owner_email', b.cancel_reason);
  perform public.enc_booking_mail(b, 'cancelled', b.email);
  perform public.enc_booking_dispatch(b, 'cancelled');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.enc_booking_owner(p_id uuid, p_action text, p_reason text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings;
begin
  select * into b from public.enc_bookings where id = p_id and owner_id = (select auth.uid());
  if b.id is null then raise exception 'Booking not found.'; end if;
  if p_action = 'seen' then
    update public.enc_bookings set seen_at = coalesce(seen_at, now()) where id = b.id;
  elsif p_action = 'accept' then
    if b.status <> 'pending' then raise exception 'This booking isn’t waiting for a reply.'; end if;
    update public.enc_bookings set status = 'confirmed', seen_at = now(), updated_at = now() where id = b.id returning * into b;
    perform public.enc_booking_mail(b, 'accepted', b.email);
  elsif p_action in ('decline', 'cancel') then
    if b.status = 'cancelled' then return jsonb_build_object('ok', true); end if;
    update public.enc_bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = 'owner', cancel_reason = left(nullif(trim(p_reason), ''), 500), seen_at = now(), updated_at = now()
    where id = b.id returning * into b;
    perform public.enc_booking_mail(b, case when p_action = 'decline' then 'declined' else 'owner_cancelled_guest' end, b.email, b.cancel_reason);
    perform public.enc_booking_dispatch(b, 'cancelled');
  elsif p_action = 'paid' then
    if b.pay_status not in ('waiting','claimed') then raise exception 'This booking has nothing to pay.'; end if;
    update public.enc_bookings set pay_status = 'paid', paid_at = now(), seen_at = now(), updated_at = now() where id = b.id returning * into b;
    perform public.enc_booking_mail(b, 'paid', b.email);
  else
    raise exception 'Unknown action';
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Busy times from Google Calendar, every 15 minutes.
select cron.unschedule('enc-cal-sync') where exists (select 1 from cron.job where jobname = 'enc-cal-sync');
select cron.schedule('enc-cal-sync', '*/15 * * * *', $cron$select public.enc_connect_post('{"action":"sync"}'::jsonb)$cron$);
