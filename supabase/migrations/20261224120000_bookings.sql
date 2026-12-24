-- Bookings, built to Figma "V1 · 11 Bookings" (694:499).
-- A business owner has one booking page (slug), event types people can book, weekly hours and booking rules.
-- People book on the public page through the security-definer RPCs below; they never touch the tables directly.
-- Payment, when the owner takes it, is a bank transfer straight to the owner (as with invoices): Encirco never
-- holds the money. The owner marks a booking paid.

create table if not exists public.enc_booking_pages (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  business_id uuid references public.enc_businesses(id) on delete set null,
  slug text unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  title text check (length(title) <= 80),
  about text check (length(about) <= 300),
  logo_url text check (length(logo_url) <= 500),
  show_rc boolean not null default true,
  take_payment boolean not null default true,
  tz text not null default 'Africa/Lagos',
  hours jsonb not null default '[{"d":1,"on":true,"r":[["09:00","17:00"]]},{"d":2,"on":true,"r":[["09:00","17:00"]]},{"d":3,"on":true,"r":[["09:00","17:00"]]},{"d":4,"on":true,"r":[["09:00","17:00"]]},{"d":5,"on":true,"r":[["09:00","17:00"]]},{"d":6,"on":false,"r":[]},{"d":7,"on":false,"r":[]}]',
  min_notice_min int not null default 240 check (min_notice_min between 0 and 20160),
  buffer_min int not null default 15 check (buffer_min between 0 and 240),
  horizon_days int not null default 60 check (horizon_days between 1 and 365),
  daily_limit int not null default 0 check (daily_limit between 0 and 50),
  block_holidays boolean not null default true,
  confirm_manual boolean not null default false,
  cancel_hours int not null default 24 check (cancel_hours between 0 and 336),
  phone text check (length(phone) <= 30),
  address text check (length(address) <= 200),
  bg jsonb not null default '{"kind":"plain","value":"plain","dim":20,"card":"light"}',
  bg_all boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.enc_event_types (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$'),
  title text not null check (length(title) between 1 and 80),
  description text check (length(description) <= 500),
  duration_min int not null default 30 check (duration_min between 5 and 720),
  price numeric(12,2) not null default 0 check (price >= 0 and price <= 100000000),
  locations jsonb not null default '[{"kind":"meet"}]',
  visible boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create table if not exists public.enc_bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  event_type_id uuid references public.enc_event_types(id) on delete set null,
  token text not null unique default encode(extensions.gen_random_bytes(15), 'hex'),
  code text not null unique default upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 6)),
  title text not null,
  duration_min int not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  name text not null check (length(name) between 1 and 120),
  email text not null check (length(email) <= 200),
  phone text check (length(phone) <= 40),
  notes text check (length(notes) <= 2000),
  guests jsonb not null default '[]',
  location jsonb not null default '{}',
  price numeric(12,2) not null default 0,
  status text not null default 'confirmed' check (status in ('pending','confirmed','cancelled')),
  pay_status text not null default 'none' check (pay_status in ('none','waiting','claimed','paid')),
  paid_at timestamptz,
  claimed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by text check (cancelled_by in ('guest','owner')),
  cancel_reason text check (length(cancel_reason) <= 500),
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enc_bookings_owner_start on public.enc_bookings (owner_id, start_at);
create index if not exists enc_event_types_owner on public.enc_event_types (owner_id, position);

-- Nigerian public holidays (Islamic dates are the expected ones; the government confirms them nearer the day).
create table if not exists public.enc_public_holidays (day date primary key, name text not null);
insert into public.enc_public_holidays (day, name) values
  ('2026-01-01','New Year’s Day'),('2026-03-20','Eid al-Fitr'),('2026-03-21','Eid al-Fitr'),('2026-04-03','Good Friday'),('2026-04-06','Easter Monday'),
  ('2026-05-01','Workers’ Day'),('2026-05-27','Eid al-Adha'),('2026-05-28','Eid al-Adha'),('2026-06-12','Democracy Day'),('2026-08-26','Eid-el-Maulud'),
  ('2026-10-01','Independence Day'),('2026-12-25','Christmas Day'),('2026-12-26','Boxing Day'),
  ('2027-01-01','New Year’s Day'),('2027-03-10','Eid al-Fitr'),('2027-03-11','Eid al-Fitr'),('2027-03-26','Good Friday'),('2027-03-29','Easter Monday'),
  ('2027-05-01','Workers’ Day'),('2027-05-17','Eid al-Adha'),('2027-05-18','Eid al-Adha'),('2027-06-12','Democracy Day'),('2027-08-15','Eid-el-Maulud'),
  ('2027-10-01','Independence Day'),('2027-12-25','Christmas Day'),('2027-12-26','Boxing Day')
on conflict (day) do nothing;

alter table public.enc_booking_pages enable row level security;
alter table public.enc_event_types enable row level security;
alter table public.enc_bookings enable row level security;
alter table public.enc_public_holidays enable row level security;

drop policy if exists "booking pages: own" on public.enc_booking_pages;
create policy "booking pages: own" on public.enc_booking_pages for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "event types: own" on public.enc_event_types;
create policy "event types: own" on public.enc_event_types for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "bookings: read own" on public.enc_bookings;
create policy "bookings: read own" on public.enc_bookings for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "holidays: read" on public.enc_public_holidays;
create policy "holidays: read" on public.enc_public_holidays for select to anon, authenticated using (true);

-- Slugs that can't be booking pages (they would clash with encir.co itself).
create or replace function public.enc_booking_reserved(p text) returns boolean language sql immutable set search_path to '' as $$
  select p = any (array['www','app','api','admin','mail','email','dashboard','login','signup','ops','help','support','docs','blog','b','i','r',
    'encirco','book','booking','bookings','pricing','status','partners','static','assets','cdn','ns1','ns2','smtp','imap','ftp','test','staging','dev','start','send']) -- start/send are live encir.co hosts
$$;

create or replace function public.enc_booking_pages_guard() returns trigger language plpgsql set search_path to '' as $$
begin
  new.updated_at := now();
  if new.slug is not null then
    new.slug := lower(new.slug);
    if public.enc_booking_reserved(new.slug) then raise exception 'That address is taken. Try another.'; end if;
  end if;
  if new.business_id is not null and not exists (select 1 from public.enc_businesses b where b.id = new.business_id and b.owner_id = new.owner_id) then
    new.business_id := null;
  end if;
  return new;
end $$;
drop trigger if exists enc_booking_pages_guard on public.enc_booking_pages;
create trigger enc_booking_pages_guard before insert or update on public.enc_booking_pages for each row execute function public.enc_booking_pages_guard();

create or replace function public.enc_touch_updated() returns trigger language plpgsql set search_path to '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists enc_event_types_touch on public.enc_event_types;
create trigger enc_event_types_touch before update on public.enc_event_types for each row execute function public.enc_touch_updated();

-- Is this address free? (For the Booking page tab.)
create or replace function public.enc_booking_slug_free(p_slug text) returns boolean language sql stable security definer set search_path to '' as $$
  select lower(p_slug) ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' and not public.enc_booking_reserved(lower(p_slug))
    and not exists (select 1 from public.enc_booking_pages p where p.slug = lower(p_slug) and p.owner_id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid))
$$;

-- Free start times for one event type, by day ('YYYY-MM-DD' → ['HH:MI', …]), between two dates.
-- p_skip leaves out one booking (when that booking is being moved).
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
                 and b.start_at < en + make_interval(mins => pg.buffer_min) and b.end_at + make_interval(mins => pg.buffer_min) > st) then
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

-- What the public page shows about the business.
create or replace function public.enc_booking_head(pg public.enc_booking_pages) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('slug', pg.slug, 'title', coalesce(nullif(pg.title, ''), b.name, pr.workspace_name, pr.full_name, 'Bookings'),
    'about', pg.about, 'logo', pg.logo_url, 'tz', pg.tz, 'bg', pg.bg, 'cancel_hours', pg.cancel_hours,
    'rc', case when pg.show_rc and b.rc_number is not null then b.rc_number end,
    'host', pr.full_name, 'take_payment', pg.take_payment)
  from (select 1) one
  left join public.enc_businesses b on b.id = pg.business_id
  left join public.enc_profiles pr on pr.id = pg.owner_id
$$;

create or replace function public.enc_booking_event_json(e public.enc_event_types) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('slug', e.slug, 'title', e.title, 'description', e.description, 'duration', e.duration_min, 'price', e.price,
    'locations', (select coalesce(jsonb_agg(jsonb_build_object('kind', l->>'kind', 'label', case l->>'kind' when 'in_person' then l->>'detail' end)), '[]') from jsonb_array_elements(e.locations) l))
$$;

-- The business page: the page and its visible event types.
create or replace function public.enc_booking_public(p_slug text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare pg public.enc_booking_pages;
begin
  select * into pg from public.enc_booking_pages where slug = lower(p_slug);
  if pg.owner_id is null then return null; end if;
  return jsonb_build_object('page', public.enc_booking_head(pg),
    'events', (select coalesce(jsonb_agg(public.enc_booking_event_json(e) order by e.position, e.created_at), '[]') from public.enc_event_types e where e.owner_id = pg.owner_id and e.visible));
end $$;

-- One event type (hidden ones too: their link is the secret link) and its free times for a month.
create or replace function public.enc_booking_public_event(p_slug text, p_event text, p_month date default null) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare pg public.enc_booking_pages; e public.enc_event_types; m date;
begin
  select * into pg from public.enc_booking_pages where slug = lower(p_slug);
  if pg.owner_id is null then return null; end if;
  select * into e from public.enc_event_types where owner_id = pg.owner_id and slug = lower(p_event);
  if e.id is null then return jsonb_build_object('page', public.enc_booking_head(pg), 'event', null); end if;
  m := date_trunc('month', coalesce(p_month, (now() at time zone pg.tz)::date))::date;
  return jsonb_build_object('page', public.enc_booking_head(pg), 'event', public.enc_booking_event_json(e),
    'month', to_char(m, 'YYYY-MM'), 'days', public.enc_booking_free(e.id, m, (m + interval '1 month - 1 day')::date),
    'until', to_char((now() at time zone pg.tz)::date + pg.horizon_days, 'YYYY-MM-DD'));
end $$;

-- Everything about one booking, for emails and the guest's booking page.
create or replace function public.enc_booking_doc(b public.enc_bookings) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('id', b.id, 'token', b.token, 'code', b.code, 'title', b.title, 'duration', b.duration_min,
    'start_at', b.start_at, 'end_at', b.end_at, 'name', b.name, 'email', b.email, 'phone', b.phone, 'notes', b.notes, 'guests', b.guests,
    'location', b.location, 'price', b.price, 'status', b.status, 'pay_status', b.pay_status, 'paid_at', b.paid_at,
    'cancelled_at', b.cancelled_at, 'cancelled_by', b.cancelled_by, 'event_slug', e.slug,
    'page', public.enc_booking_head(pg),
    'pay', case when b.pay_status in ('waiting','claimed') and s.account_no is not null then jsonb_build_object('bank', s.bank, 'account_no', s.account_no, 'account_name', s.account_name) end,
    'owner_email', coalesce(s.email, u.email))
  from public.enc_booking_pages pg
  left join public.enc_event_types e on e.id = b.event_type_id
  left join public.enc_invoice_settings s on s.owner_id = b.owner_id
  left join auth.users u on u.id = b.owner_id
  where pg.owner_id = b.owner_id
$$;

create or replace function public.enc_booking_mail(b public.enc_bookings, p_kind text, p_to text, p_note text default null) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if p_to is null or p_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return; end if;
  perform public.enc_mail_post(jsonb_build_object('type', 'booking', 'kind', p_kind, 'to', lower(p_to), 'doc', public.enc_booking_doc(b), 'note', p_note));
exception when others then null; -- a failed email never undoes the booking
end $$;

-- Book a time. Checks the time is still free, then emails the guest and the owner.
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
  owner_mail := public.enc_booking_doc(b)->>'owner_email';
  perform public.enc_booking_mail(b, case when b.status = 'pending' then 'requested' else 'confirmed' end, b.email);
  perform public.enc_booking_mail(b, case when b.status = 'pending' then 'owner_request' else 'owner_new' end, owner_mail);
  return jsonb_build_object('token', b.token);
end $$;

-- The guest's booking page.
create or replace function public.enc_booking_get(p_token text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare b public.enc_bookings; doc jsonb;
begin
  if coalesce(length(p_token), 0) < 20 then return null; end if;
  select * into b from public.enc_bookings where token = p_token;
  if b.id is null then return null; end if;
  doc := public.enc_booking_doc(b) - 'owner_email';
  return doc;
end $$;

-- The guest cancels.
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
  return jsonb_build_object('ok', true);
end $$;

-- The guest moves the booking to another free time.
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
  perform public.enc_booking_mail(b, 'owner_moved', public.enc_booking_doc(b)->>'owner_email');
  perform public.enc_booking_mail(b, 'moved', b.email);
  return jsonb_build_object('ok', true, 'token', b.token);
end $$;

-- The guest says they've sent the money. Nothing is marked paid until the owner checks.
create or replace function public.enc_booking_claim(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b public.enc_bookings;
begin
  select * into b from public.enc_bookings where token = p_token and length(p_token) >= 20;
  if b.id is null or b.pay_status not in ('waiting','claimed') or b.status = 'cancelled' then raise exception 'There’s nothing to pay on this booking.'; end if;
  if b.claimed_at is not null and b.claimed_at > now() - interval '10 minutes' then return jsonb_build_object('ok', true, 'again', true); end if;
  update public.enc_bookings set pay_status = 'claimed', claimed_at = now(), updated_at = now() where id = b.id returning * into b;
  perform public.enc_booking_mail(b, 'owner_claimed', public.enc_booking_doc(b)->>'owner_email');
  return jsonb_build_object('ok', true);
end $$;

-- The owner's actions on a booking: accept, decline, cancel, paid, seen.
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
  elsif p_action = 'paid' then
    if b.pay_status not in ('waiting','claimed') then raise exception 'This booking has nothing to pay.'; end if;
    update public.enc_bookings set pay_status = 'paid', paid_at = now(), seen_at = now(), updated_at = now() where id = b.id returning * into b;
    perform public.enc_booking_mail(b, 'paid', b.email);
  else
    raise exception 'Unknown action';
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.enc_booking_free(uuid, date, date, uuid) from public, anon, authenticated;
revoke all on function public.enc_booking_head(public.enc_booking_pages) from public, anon, authenticated;
revoke all on function public.enc_booking_doc(public.enc_bookings) from public, anon, authenticated;
revoke all on function public.enc_booking_mail(public.enc_bookings, text, text, text) from public, anon, authenticated;
revoke all on function public.enc_booking_pages_guard() from public, anon, authenticated;
grant execute on function public.enc_booking_public(text) to anon, authenticated;
grant execute on function public.enc_booking_public_event(text, text, date) to anon, authenticated;
grant execute on function public.enc_booking_create(text, text, timestamptz, text, text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.enc_booking_get(text) to anon, authenticated;
grant execute on function public.enc_booking_cancel(text, text) to anon, authenticated;
grant execute on function public.enc_booking_reschedule(text, timestamptz) to anon, authenticated;
grant execute on function public.enc_booking_claim(text) to anon, authenticated;
revoke all on function public.enc_booking_slug_free(text) from public, anon;
grant execute on function public.enc_booking_slug_free(text) to authenticated;
revoke all on function public.enc_booking_owner(uuid, text, text) from public, anon;
grant execute on function public.enc_booking_owner(uuid, text, text) to authenticated;
