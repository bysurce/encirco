-- Bank marketers and other referrers (encir.co/refer).
-- 1. People apply on /refer (enc_marketer_applications). Staff approve them in the admin: that creates a reseller
--    partner with a referral code (its slug) and gives them Partner portal access.
-- 2. A customer who arrives through encir.co/r/<code> is tied to that partner (enc_claim_referral) and so is every
--    filing they start afterwards. Marketers can also start a filing for a customer (enc_referral_invite): the
--    customer gets an email from Queen with the marketer's link and finishes and pays themselves.
-- 3. When a referred filing is paid with real money, a pending commission row is created at the partner's rate.

-- ---------- applications ----------
create table if not exists public.enc_marketer_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  phone text not null check (char_length(phone) between 7 and 30),
  bank text not null check (char_length(bank) between 2 and 120),
  role text check (char_length(role) <= 120),
  city text check (char_length(city) <= 120),
  volume text check (char_length(volume) <= 40),
  note text check (char_length(note) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  partner_id uuid references public.enc_partners (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.enc_marketer_applications enable row level security;
drop policy if exists "anyone applies" on public.enc_marketer_applications;
create policy "anyone applies" on public.enc_marketer_applications for insert to anon, authenticated
  with check (status = 'pending' and partner_id is null and reviewed_by is null and reviewed_at is null);
drop policy if exists "staff read applications" on public.enc_marketer_applications;
create policy "staff read applications" on public.enc_marketer_applications for select to authenticated using ((select public.enc_is_staff()));
drop policy if exists "admin review applications" on public.enc_marketer_applications;
create policy "admin review applications" on public.enc_marketer_applications for update to authenticated using ((select public.enc_is_admin())) with check ((select public.enc_is_admin()));
grant insert on public.enc_marketer_applications to anon, authenticated;

-- ---------- attribution ----------
alter table public.enc_profiles
  add column if not exists referred_by uuid references public.enc_partners (id) on delete set null,
  add column if not exists referred_at timestamptz;
alter table public.enc_filings add column if not exists referred_by uuid references public.enc_partners (id) on delete set null;
create index if not exists enc_filings_referred_by on public.enc_filings (referred_by) where referred_by is not null;
create index if not exists enc_profiles_referred_by on public.enc_profiles (referred_by) where referred_by is not null;
create unique index if not exists enc_partner_commissions_one_per_filing on public.enc_partner_commissions (filing_id) where filing_id is not null;

-- Public: is this a live referral code? Returns the marketer's display name and bank for the landing banner.
create or replace function public.enc_referral_lookup(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('code', p.slug, 'name', p.name, 'bank', a.bank)
    from public.enc_partners p left join public.enc_marketer_applications a on a.partner_id = p.id and a.status = 'approved'
   where p.slug = lower(trim(p_code)) and p.kind = 'reseller' and p.status = 'active'
   limit 1;
$$;
revoke all on function public.enc_referral_lookup(text) from public;
grant execute on function public.enc_referral_lookup(text) to anon, authenticated;

-- Signed-in customer: tie this account to the marketer whose link they used. First link wins; no self-referral;
-- only accounts younger than 60 days, and only filings not yet paid.
create or replace function public.enc_claim_referral(p_code text)
returns text language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid()); pid uuid; pname text; prof public.enc_profiles;
begin
  if me is null then return null; end if;
  select id, name into pid, pname from public.enc_partners where slug = lower(trim(p_code)) and kind = 'reseller' and status = 'active';
  if pid is null then return null; end if;
  if exists (select 1 from public.enc_partner_members where partner_id = pid and user_id = me) then return null; end if;
  select * into prof from public.enc_profiles where id = me;
  if prof.id is null or prof.referred_by is not null or prof.created_at < now() - interval '60 days' then return null; end if;
  update public.enc_profiles set referred_by = pid, referred_at = now() where id = me;
  update public.enc_filings set referred_by = pid where owner_id = me and referred_by is null and partner_id is null and coalesce(payment_status, 'unpaid') <> 'paid';
  return pname;
end $$;
revoke all on function public.enc_claim_referral(text) from public, anon;
grant execute on function public.enc_claim_referral(text) to authenticated;

-- New filings inherit the owner's marketer (API filings belong to their API partner instead).
create or replace function public.enc_filing_referral()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.referred_by is null and new.partner_id is null then
    select referred_by into new.referred_by from public.enc_profiles where id = new.owner_id;
  end if;
  return new;
end $$;
drop trigger if exists enc_filing_referral on public.enc_filings;
create trigger enc_filing_referral before insert on public.enc_filings for each row execute function public.enc_filing_referral();

-- Paid with real money → pending commission at the partner's rate (once per filing).
create or replace function public.enc_referral_commission()
returns trigger language plpgsql security definer set search_path to '' as $$
declare pct numeric; who text; amt bigint;
begin
  if new.referred_by is null or new.payment_status is distinct from 'paid' or old.payment_status is not distinct from 'paid' then return new; end if;
  if not coalesce(new.livemode, true) or coalesce(new.amount_ngn, 0) <= 0 then return new; end if;
  select commission_pct into pct from public.enc_partners where id = new.referred_by and kind = 'reseller';
  if coalesce(pct, 0) <= 0 then return new; end if;
  amt := round(new.amount_ngn * pct / 100);
  select coalesce(nullif(trim(p.full_name), ''), split_part(u.email, '@', 1)) into who from auth.users u left join public.enc_profiles p on p.id = u.id where u.id = new.owner_id;
  insert into public.enc_partner_commissions (partner_id, business_id, filing_id, description, amount_ngn, status)
  values (new.referred_by, new.business_id, new.id, left(concat_ws(' · ', coalesce(nullif(new.title, ''), new.filing_slug), who), 200), amt, 'pending')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists enc_referral_commission on public.enc_filings;
create trigger enc_referral_commission after update of payment_status on public.enc_filings for each row execute function public.enc_referral_commission();

-- What a marketer sees about the customers they brought (names and filing progress only, no documents).
create or replace function public.enc_partner_referrals(p_partner uuid)
returns table (filing_id uuid, customer text, filing text, status text, payment_status text, amount_ngn integer, created_at timestamptz, paid_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select f.id, coalesce(nullif(trim(p.full_name), ''), 'Customer'), coalesce(fp.service, f.filing_slug), f.status, f.payment_status, f.amount_ngn, f.created_at, f.paid_at
    from public.enc_filings f
    left join public.enc_profiles p on p.id = f.owner_id
    left join public.enc_filing_prices fp on fp.slug = f.filing_slug
   where f.referred_by = p_partner
     and (exists (select 1 from public.enc_partner_members m where m.partner_id = p_partner and m.user_id = (select auth.uid())) or public.enc_is_staff())
   order by f.created_at desc
   limit 500;
$$;
revoke all on function public.enc_partner_referrals(uuid) from public, anon;
grant execute on function public.enc_partner_referrals(uuid) to authenticated;

-- Marketer starts a filing for a customer: logs it as a referral handoff and emails the customer (from Queen)
-- a link that ties them to the marketer and opens that registration. At most 40 a day per marketer.
create or replace function public.enc_referral_invite(p_partner uuid, p_name text, p_email text, p_phone text, p_filing text, p_note text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid()); p public.enc_partners; em text := lower(trim(p_email)); h uuid; secret text; who text; bank text; svc text;
begin
  select * into p from public.enc_partners where id = p_partner and kind = 'reseller' and status = 'active';
  if p.id is null then raise exception 'Your referral account isn’t active yet.'; end if;
  if not exists (select 1 from public.enc_partner_members where partner_id = p.id and user_id = me) and not public.enc_is_staff() then raise exception 'You can’t invite customers for this partner.'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter the customer’s email address.'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Enter the customer’s name.'; end if;
  if p_filing not in ('business-name', 'company', 'scuml') then raise exception 'Choose business name, limited company or SCUML.'; end if;
  if (select count(*) from public.enc_handoffs where partner_id = p.id and kind = 'referral' and created_at > now() - interval '1 day') >= 40 then
    raise exception 'You’ve sent 40 invites today. Try again tomorrow.'; end if;
  select service into svc from public.enc_filing_prices where slug = p_filing;
  select coalesce(nullif(trim(m.name), ''), p.name) into who from public.enc_partner_members m where m.partner_id = p.id and m.user_id = me;
  select a.bank into bank from public.enc_marketer_applications a where a.partner_id = p.id and a.status = 'approved' limit 1;
  insert into public.enc_handoffs (ref, partner_id, kind, status, summary, data)
  values ('REF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)), p.id, 'referral', 'sent',
          left(trim(p_name) || ' · ' || coalesce(svc, p_filing), 200),
          jsonb_build_object('customer_name', trim(p_name), 'customer_email', em, 'customer_phone', nullif(trim(coalesce(p_phone, '')), ''), 'filing', p_filing, 'note', nullif(left(trim(coalesce(p_note, '')), 500), ''), 'invited_by', me))
  returning id into h;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
      body := jsonb_build_object('type', 'referral_invite', 'record', jsonb_build_object('id', h),
        'context', jsonb_build_object('to', em, 'customer', trim(p_name), 'marketer', coalesce(who, p.name), 'bank', bank, 'code', p.slug, 'filing', p_filing, 'service', svc, 'note', nullif(left(trim(coalesce(p_note, '')), 500), ''))),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'referral invite email failed: %', sqlerrm; end;
  return h;
end $$;
revoke all on function public.enc_referral_invite(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.enc_referral_invite(uuid, text, text, text, text, text) to authenticated;

-- Admin approves an application: a live reseller partner with a referral code and commission rate.
-- (Portal access is then given through the enc-admin-users function, which sends the set-password email.)
create or replace function public.enc_marketer_approve(p_app uuid, p_pct numeric)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare a public.enc_marketer_applications; base text; code text; pid uuid; i int := 0;
begin
  if not public.enc_is_admin() then raise exception 'Only admins can approve marketers.'; end if;
  select * into a from public.enc_marketer_applications where id = p_app for update;
  if a.id is null then raise exception 'Application not found.'; end if;
  if a.status = 'approved' and a.partner_id is not null then return jsonb_build_object('partner_id', a.partner_id, 'code', (select slug from public.enc_partners where id = a.partner_id), 'email', a.email, 'name', a.full_name); end if;
  if p_pct is null or p_pct <= 0 or p_pct > 50 then raise exception 'Set a commission between 0.1%% and 50%%.'; end if;
  base := trim(both '-' from regexp_replace(lower(split_part(a.full_name, ' ', 1)), '[^a-z0-9]+', '-', 'g'));
  if base = '' then base := 'ref'; end if;
  loop
    code := left(base, 14) || '-' || lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    exit when not exists (select 1 from public.enc_partners where slug = code);
    i := i + 1; if i > 20 then raise exception 'Couldn’t make a referral code, try again.'; end if;
  end loop;
  insert into public.enc_partners (kind, name, slug, status, contact_email, commission_pct)
  values ('reseller', a.full_name, code, 'active', lower(a.email), p_pct) returning id into pid;
  update public.enc_marketer_applications set status = 'approved', partner_id = pid, reviewed_by = (select auth.uid()), reviewed_at = now() where id = a.id;
  return jsonb_build_object('partner_id', pid, 'code', code, 'email', lower(a.email), 'name', a.full_name);
end $$;
revoke all on function public.enc_marketer_approve(uuid, numeric) from public, anon;
grant execute on function public.enc_marketer_approve(uuid, numeric) to authenticated;

-- Applications email the team and thank the applicant.
create or replace function public.enc_notify_marketer_application()
returns trigger language plpgsql security definer set search_path to '' as $$
declare secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
      body := jsonb_build_object('type', 'marketer_application', 'record', to_jsonb(new)),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'marketer application email failed: %', sqlerrm; end;
  return new;
end $$;
drop trigger if exists enc_notify_marketer_application on public.enc_marketer_applications;
create trigger enc_notify_marketer_application after insert on public.enc_marketer_applications for each row execute function public.enc_notify_marketer_application();

-- The commission rate shown on encir.co/refer and used as the default when approving.
insert into public.enc_site_settings (key, value) values ('refer_commission_pct', '') on conflict (key) do nothing;

-- Follow-up (applied separately as marketers_drop_referred_fk): referred_by has no foreign key, so
-- filings↔partners embeds stay unambiguous. The admin filings query also names enc_filings_partner_id_fkey.
alter table public.enc_filings drop constraint if exists enc_filings_referred_by_fkey;
alter table public.enc_profiles drop constraint if exists enc_profiles_referred_by_fkey;
