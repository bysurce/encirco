-- Business bank accounts asked for during a company or business name registration go to the bank's partner.
-- * enc_partners.banks: the banks (keys from the registration's bank list, e.g. 'gtbank') a bank partner serves.
-- * When the registration is paid, a bank_account handoff is created for that partner (Partner portal → Requests),
--   the partner is emailed and their webhooks get account_request.created. BVN and proof of address are optional
--   for the customer; if either is missing we email them for it, and they add it on the registration page later.
-- * The handoff's data is a snapshot (enc_bank_lead_data) refreshed when documents arrive, the BVN is added or the
--   registration is approved (RC number, certificate, TIN, status report, MEMART).
-- * Bank partners can also refer customers and file for them, like marketers (kind in ('reseller','bank')).

alter table public.enc_partners add column if not exists banks text[] not null default '{}';

-- Bank partners' documents: they can read the files listed on their own requests.
drop policy if exists "enc vault: bank partners read request files" on storage.objects;
create policy "enc vault: bank partners read request files" on storage.objects for select using (
  bucket_id = 'enc-vault' and exists (
    select 1 from public.enc_documents d join public.enc_handoffs h on h.filing_id = d.filing_id
     where d.path = objects.name and h.kind = 'bank_account' and h.partner_id in (select public.enc_partner_ids())
       and d.kind in ('proof_address', 'cert', 'certificate', 'tin', 'status', 'memart', 'nin', 'photo', 'signature')));

create or replace function public.enc_bank_name(k text) returns text language sql immutable set search_path = '' as $$
  select coalesce(case k when 'gtbank' then 'GTBank' when 'moniepoint' then 'Moniepoint' when 'sterling' then 'Sterling'
    when 'uba' then 'UBA' when 'premiumtrust' then 'PremiumTrust' end, initcap(coalesce(k, ''))) $$;

create or replace function public.enc_bank_lead_data(p_filing uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare f record; d jsonb; ba jsonb; who record; docs jsonb; dirs jsonb; nm text; addr text; co boolean;
begin
  select * into f from public.enc_filings where id = p_filing;
  if not found then return null; end if;
  d := coalesce(f.data, '{}'); ba := coalesce(d->'bank_account', '{}'); co := f.filing_slug = 'company';
  select coalesce(nullif(trim(p.full_name), ''), split_part(u.email, '@', 1)) as name, u.email, p.phone into who
    from auth.users u left join public.enc_profiles p on p.id = u.id where u.id = f.owner_id;
  nm := coalesce(nullif(d->>'reserved_name', ''), d->'names'->>0, f.title);
  addr := concat_ws(', ', nullif(d->'address'->>'street', ''), nullif(d->'address'->>'state', ''));
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'kind', x.kind, 'path', x.path) order by x.created_at), '[]') into docs
    from public.enc_documents x
   where x.filing_id = f.id and x.kind in ('proof_address', 'cert', 'certificate', 'tin', 'status', 'memart', 'nin', 'photo', 'signature');
  select coalesce(jsonb_agg(jsonb_build_object(
      'name', concat_ws(' ', nullif(p->>'first', ''), nullif(p->>'middle', ''), nullif(p->>'last', '')),
      'nin', p->>'nin', 'role', case when co then 'Director' else 'Proprietor' end,
      'phone', p->>'phone', 'email', p->>'email')), '[]') into dirs
    from jsonb_array_elements(case when jsonb_typeof(d->'directors') = 'array' then d->'directors' else '[]' end) p;
  return jsonb_strip_nulls(jsonb_build_object(
    'company_name', nm,
    'registered_name', case when f.status = 'approved' then nm end,
    'rc_number', case when f.rc_number is not null then (case when co then 'RC ' else 'BN ' end) || regexp_replace(f.rc_number, '^\s*(RC|BN)\s*', '', 'i') end,
    'registered_on', case when f.status = 'approved' then f.updated_at end,
    'registration', case f.status when 'approved' then 'Registered' when 'in_review' then 'Filed with the CAC' else 'In progress' end,
    'registered_address', nullif(addr, ''),
    'nature_of_business', coalesce(nullif(d->>'description', ''), nullif(d->>'activity', '')),
    'tin', nullif(d->>'tin', ''),
    'entity', case when co then 'Private company limited by shares' else 'Business name' end,
    'bank', public.enc_bank_name(ba->>'bank'), 'bank_key', ba->>'bank',
    'account_type', 'Business current account',
    'signatory_bvn', nullif(ba->>'bvn', ''),
    'proof_of_address', exists (select 1 from public.enc_documents x where x.filing_id = f.id and x.kind = 'proof_address'),
    'requested_by', coalesce(nullif(d->'customer'->>'name', ''), who.name),
    'contact_email', coalesce(nullif(d->'customer'->>'email', ''), nullif(d->>'email', ''), who.email),
    'contact_phone', coalesce(nullif(d->'customer'->>'phone', ''), nullif(d->>'phone', ''), who.phone),
    'directors', dirs, 'documents', docs, 'livemode', coalesce(f.livemode, true)));
end $$;
revoke all on function public.enc_bank_lead_data(uuid) from public, anon, authenticated;

-- Emits a handoff event to the bank partner's webhooks (through the API function).
create or replace function public.enc_handoff_emit(p_type text, p_handoff uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/api/internal/events',
      body := jsonb_build_object('type', p_type, 'handoff_id', p_handoff),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'handoff event failed: %', sqlerrm; end;
end $$;

-- Refreshes the snapshot on every open bank request for a registration, logs what changed and tells the bank.
create or replace function public.enc_bank_lead_refresh(p_filing uuid, p_title text default null, p_detail text default null, p_mail boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare h record; nd jsonb;
begin
  nd := public.enc_bank_lead_data(p_filing);
  if nd is null then return; end if;
  for h in update public.enc_handoffs set data = coalesce(data, '{}') || nd, updated_at = now()
            where filing_id = p_filing and kind = 'bank_account' and status not in ('done', 'declined') returning * loop
    if p_title is not null then
      insert into public.enc_handoff_events (handoff_id, actor_kind, actor_name, title, detail) values (h.id, 'system', 'Encirco', p_title, p_detail);
      perform public.enc_handoff_emit('account_request.updated', h.id);
      if p_mail then perform public.enc_mail_post(jsonb_build_object('type', 'bank_lead', 'record', to_jsonb(h), 'context', jsonb_build_object('update', p_title, 'detail', p_detail))); end if;
    end if;
  end loop;
end $$;
revoke all on function public.enc_bank_lead_refresh(uuid, text, text, boolean) from public, anon, authenticated;

-- Paid → send the request to the bank partner. Approved → certificate and RC number go to the bank.
create or replace function public.enc_bank_lead() returns trigger
language plpgsql security definer set search_path = '' as $$
declare bk text; pt record; hid uuid; nd jsonb; missing text[];
begin
  if new.filing_slug not in ('company', 'business-name') or coalesce((new.data->'bank_account'->>'want')::boolean, false) is false then return new; end if;
  bk := new.data->'bank_account'->>'bank';
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' and bk is not null then
    select * into pt from public.enc_partners where kind = 'bank' and status <> 'paused' and bk = any(banks)
     order by (status = 'active') desc, created_at limit 1;
    if pt.id is not null and not exists (select 1 from public.enc_handoffs where filing_id = new.id and kind = 'bank_account') then
      nd := public.enc_bank_lead_data(new.id);
      insert into public.enc_handoffs (partner_id, business_id, filing_id, kind, status, summary, data, due_at)
      values (pt.id, new.business_id, new.id, 'bank_account', 'sent',
              left(concat_ws(' · ', nd->>'company_name', 'Business current account', nd->>'requested_by'), 200), nd,
              now() + make_interval(hours => coalesce(pt.sla_hours, 48)))
      returning id into hid;
      insert into public.enc_handoff_events (handoff_id, actor_kind, actor_name, title, detail)
      values (hid, 'system', 'Encirco', 'Request sent', 'Registration paid. The certificate and RC number follow when the Corporate Affairs Commission approves it.');
      insert into public.enc_filing_events (filing_id, kind, title, detail)
      values (new.id, 'bank', 'Business account request sent to ' || public.enc_bank_name(bk), public.enc_bank_name(bk) || ' gets in touch to open the account once you’re registered.');
    elsif pt.id is null then
      -- No partner for this bank yet: the team sends it by hand from Partner handoffs.
      perform public.enc_mail_post(jsonb_build_object('type', 'bank_unrouted', 'record', to_jsonb(new), 'context', jsonb_build_object('bank', public.enc_bank_name(bk))));
    end if;
    missing := array_remove(array[
      case when coalesce(new.data->'bank_account'->>'bvn', '') = '' then 'bvn' end,
      case when not exists (select 1 from public.enc_documents where filing_id = new.id and kind = 'proof_address') then 'proof_address' end], null);
    if cardinality(missing) > 0 then
      -- Through the existing "message from Queen" email (to the customer, or the marketer who filed).
      perform public.enc_filing_event_mail('message', new.id, jsonb_build_object('id', new.id::text || '-bank-needs', 'at', now(), 'label', 'Your ' || public.enc_bank_name(bk) || ' business account',
        'message', public.enc_bank_name(bk) || ' still needs ' || array_to_string(array(select case m when 'bvn' then 'the BVN of the person who will sign on the account' else 'a proof of address (a utility bill, tenancy agreement or bank statement from the last 3 months)' end from unnest(missing) m), ' and ')
          || ' to open the business account. Add ' || case when cardinality(missing) > 1 then 'them' else 'it' end || ' on the registration page, under Overview. It doesn’t hold up the registration.'));
    end if;
  end if;
  if new.status = 'approved' and old.status is distinct from 'approved' then
    perform public.enc_bank_lead_refresh(new.id, 'Registration approved',
      concat_ws(' · ', case when new.rc_number is not null then (case when new.filing_slug = 'company' then 'RC ' else 'BN ' end) || regexp_replace(new.rc_number, '^\s*(RC|BN)\s*', '', 'i') end,
        'Certificate and documents are in the KYC pack. You can open the account now.'), true);
  end if;
  return new;
end $$;
drop trigger if exists enc_bank_lead on public.enc_filings;
create trigger enc_bank_lead after update on public.enc_filings for each row execute function public.enc_bank_lead();

-- New bank request → email the partner and call their webhooks.
create or replace function public.enc_handoff_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'bank_account' then
    perform public.enc_mail_post(jsonb_build_object('type', 'bank_lead', 'record', to_jsonb(new)));
    perform public.enc_handoff_emit('account_request.created', new.id);
  end if;
  return new;
end $$;
drop trigger if exists enc_handoff_created on public.enc_handoffs;
create trigger enc_handoff_created after insert on public.enc_handoffs for each row execute function public.enc_handoff_created();

-- Documents arriving or going (proof of address, approval files) refresh the bank's copy.
create or replace function public.enc_bank_doc() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  r := case when tg_op = 'DELETE' then old else new end;
  if r.filing_id is null or not exists (select 1 from public.enc_handoffs where filing_id = r.filing_id and kind = 'bank_account' and status not in ('done', 'declined')) then return null; end if;
  if tg_op = 'INSERT' and r.kind = 'proof_address' then
    perform public.enc_bank_lead_refresh(r.filing_id, 'Proof of address added', 'The customer uploaded it. It’s in the KYC pack.', false);
  else
    perform public.enc_bank_lead_refresh(r.filing_id);
  end if;
  return null;
end $$;
drop trigger if exists enc_bank_doc on public.enc_documents;
create trigger enc_bank_doc after insert or delete on public.enc_documents for each row execute function public.enc_bank_doc();

-- The customer (or the marketer who filed) adds the BVN later. p_bvn null just refreshes the bank's copy.
create or replace function public.enc_bank_details(p_filing uuid, p_bvn text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record; b text := regexp_replace(coalesce(p_bvn, ''), '\D', '', 'g');
begin
  select * into f from public.enc_filings where id = p_filing;
  if not found or not (f.owner_id = (select auth.uid()) or public.enc_is_staff()) then raise exception 'Registration not found' using errcode = 'P0002'; end if;
  if coalesce((f.data->'bank_account'->>'want')::boolean, false) is false then raise exception 'This registration didn’t ask for a business account.'; end if;
  if p_bvn is not null then
    if b !~ '^\d{11}$' then raise exception 'A BVN has 11 digits.'; end if;
    update public.enc_filings set data = jsonb_set(data, '{bank_account,bvn}', to_jsonb(b)) where id = p_filing returning * into f;
    perform public.enc_bank_lead_refresh(p_filing, 'BVN added', 'The customer added the signatory’s BVN.', false);
  else
    perform public.enc_bank_lead_refresh(p_filing);
  end if;
  return f.data->'bank_account';
end $$;
revoke all on function public.enc_bank_details(uuid, text) from public, anon;
grant execute on function public.enc_bank_details(uuid, text) to authenticated;
-- Note (live database): enc_referral_lookup, enc_claim_referral, enc_referral_invite, enc_filing_referral,
-- enc_filing_customer, enc_filing_mail_ctx, enc_marketer_ready_app and enc_referral_commission now accept
-- kind in ('reseller', 'bank') so bankers refer and file for customers like marketers.
-- enc_my_access returns each partner's banks; the API lets bank partners file from the Partner portal too.

-- Bank assignments (admin): one partner per bank, only after Encirco has checked the partner's KYC.
alter table public.enc_partners add column if not exists kyc_checked_at timestamptz, add column if not exists kyc_checked_by uuid;
-- Live: enc_partner_banks_guard (before insert/update of banks, kyc_checked_at) refuses a bank already assigned
-- elsewhere and any bank on a partner without kyc_checked_at; enc_assign_bank(p_bank, p_partner) and
-- enc_partner_kyc(p_partner, p_ok) are admin-only; enc_bank_lead routes to kind in ('bank', 'reseller');
-- enc_bank_lead_data includes each director's NIN, BVN, date of birth, gender, nationality, occupation and home address.
-- Live: enc_partner_bank_assigned (after update of banks) emails the partner when a bank is newly assigned to them
-- (type bank_lead with context.assigned, handled in encirco-email/bank.ts).

-- Blog: categories 'startups' and 'trademarks' added (enc_posts_category_check); the 9 posts from the old
-- encirco.vercel.app/blog were imported into enc_posts with their original slugs.
-- Blog covers: public bucket enc-blog (covers/<slug>.jpg, copied from Freepik by the enc-blog-images function);
-- enc_posts.cover_credit holds the photographer, shown as "Photo by … on Freepik" under the cover.
insert into storage.buckets (id, name, public) values ('enc-blog', 'enc-blog', true) on conflict (id) do nothing;
alter table public.enc_posts add column if not exists cover_credit text;
-- enc_task_tokens (no client access) + enc_use_task_token(token, purpose): short-lived single-purpose keys for one-off jobs.
-- Blog CMS: staff can upload covers to enc-blog (policies "enc blog: staff upload/update/delete"); the admin post editor
-- writes every enc_posts field. Guides (/guides/) and the Compliance library (/compliance/) list posts by category.

-- 2026-12-22 SEO for blog posts: search title, keywords and last-updated date (applied live).
alter table enc_posts add column if not exists seo_title text, add column if not exists keywords text, add column if not exists updated_at timestamptz;
create or replace function enc_posts_touch() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists enc_posts_touch on enc_posts;
create trigger enc_posts_touch before update on enc_posts for each row execute function enc_posts_touch();
