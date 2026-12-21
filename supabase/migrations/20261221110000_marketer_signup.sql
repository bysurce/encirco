-- Marketers sign up themselves on encir.co/refer/join instead of applying.
-- enc_marketer_join: the signed-in person becomes the owner of a new, active reseller partner with a referral code,
-- at the default rate in Site settings (refer_commission_pct). Their details are kept in enc_marketer_applications
-- (status 'approved'), which also emails the team and welcomes them. Staff can still pause anyone in the admin.
-- enc_marketer_payout: where commission is paid (their own bank account), editable by the marketer.

create table if not exists public.enc_partner_payouts (
  partner_id uuid primary key references public.enc_partners (id) on delete cascade,
  bank text not null check (char_length(bank) between 2 and 80),
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  account_name text not null check (char_length(account_name) between 2 and 120),
  updated_at timestamptz not null default now()
);
alter table public.enc_partner_payouts enable row level security;
drop policy if exists "member reads payout" on public.enc_partner_payouts;
create policy "member reads payout" on public.enc_partner_payouts for select to authenticated
  using (partner_id in (select public.enc_partner_ids()) or (select public.enc_is_staff()));

create or replace function public.enc_marketer_join(p_name text, p_phone text, p_bank text, p_role text, p_city text, p_volume text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid()); em text; pid uuid; code text; base text; i int := 0; pct numeric;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select m.partner_id, p.slug into pid, code from public.enc_partner_members m join public.enc_partners p on p.id = m.partner_id
   where m.user_id = me and p.kind = 'reseller' order by m.created_at limit 1;
  if pid is not null then return jsonb_build_object('partner_id', pid, 'code', code, 'existing', true); end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Enter your full name.'; end if;
  if char_length(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g')) < 7 then raise exception 'Enter your phone number.'; end if;
  if char_length(trim(coalesce(p_bank, ''))) < 2 then raise exception 'Enter your bank or company.'; end if;
  select email into em from auth.users where id = me;
  base := trim(both '-' from regexp_replace(lower(split_part(trim(p_name), ' ', 1)), '[^a-z0-9]+', '-', 'g'));
  if base = '' then base := 'ref'; end if;
  loop
    code := left(base, 14) || '-' || lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    exit when not exists (select 1 from public.enc_partners where slug = code);
    i := i + 1; if i > 20 then raise exception 'Couldn’t make your referral code, try again.'; end if;
  end loop;
  select nullif(replace(trim(value), '%', ''), '')::numeric into pct from public.enc_site_settings where key = 'refer_commission_pct';
  insert into public.enc_partners (kind, name, slug, status, contact_email, commission_pct)
  values ('reseller', left(trim(p_name), 120), code, 'active', lower(em), pct) returning id into pid;
  insert into public.enc_partner_members (partner_id, user_id, name, role, email) values (pid, me, left(trim(p_name), 120), 'owner', lower(em));
  insert into public.enc_marketer_applications (full_name, email, phone, bank, role, city, volume, status, partner_id, reviewed_at)
  values (left(trim(p_name), 120), lower(em), left(trim(p_phone), 30), left(trim(p_bank), 120), nullif(left(trim(coalesce(p_role, '')), 120), ''),
          nullif(left(trim(coalesce(p_city, '')), 120), ''), nullif(left(trim(coalesce(p_volume, '')), 40), ''), 'approved', pid, now());
  update public.enc_profiles set full_name = coalesce(nullif(trim(full_name), ''), left(trim(p_name), 120)), phone = coalesce(nullif(trim(phone), ''), left(trim(p_phone), 30)) where id = me;
  return jsonb_build_object('partner_id', pid, 'code', code, 'existing', false);
end $$;
revoke all on function public.enc_marketer_join(text, text, text, text, text, text) from public, anon;
grant execute on function public.enc_marketer_join(text, text, text, text, text, text) to authenticated;

create or replace function public.enc_marketer_payout(p_partner uuid, p_bank text, p_number text, p_name text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.enc_partner_members where partner_id = p_partner and user_id = (select auth.uid())) then
    raise exception 'You can only change your own payout details.'; end if;
  if regexp_replace(coalesce(p_number, ''), '\s', '', 'g') !~ '^[0-9]{10}$' then raise exception 'Enter your 10-digit account number.'; end if;
  insert into public.enc_partner_payouts (partner_id, bank, account_number, account_name, updated_at)
  values (p_partner, left(trim(p_bank), 80), regexp_replace(p_number, '\s', '', 'g'), left(trim(p_name), 120), now())
  on conflict (partner_id) do update set bank = excluded.bank, account_number = excluded.account_number, account_name = excluded.account_name, updated_at = now();
end $$;
revoke all on function public.enc_marketer_payout(uuid, text, text, text) from public, anon;
grant execute on function public.enc_marketer_payout(uuid, text, text, text) to authenticated;
