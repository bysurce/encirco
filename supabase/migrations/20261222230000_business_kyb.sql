-- Bringing an already-registered business to Encirco ("migration"), with know-your-business (KYB) review.
-- The owner adds the RC or BN number, the directors or proprietors (NIN, NIN slip, passport photo) and the CAC
-- documents (company: certificate, MEMART, TIN; business name: certificate and status report). Until Encirco
-- approves it, the business can't be used for filings that act on it (SCUML, bank account, annual returns, changes).

alter table public.enc_businesses
  add column if not exists kyb_status text check (kyb_status in ('draft', 'submitted', 'needs_info', 'approved', 'rejected')),
  add column if not exists kyb jsonb not null default '{}'::jsonb,
  add column if not exists kyb_note text,
  add column if not exists kyb_submitted_at timestamptz,
  add column if not exists kyb_reviewed_at timestamptz,
  add column if not exists kyb_reviewed_by uuid;
create index if not exists enc_businesses_kyb on public.enc_businesses (kyb_status) where kyb_status is not null;

-- Owners can't verify themselves: status, review fields and the verified flag are Encirco's. While a business is in
-- review or approved, its name, type, RC/BN number and KYB details are locked for the owner.
create or replace function public.enc_businesses_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') or public.enc_is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    if new.kyb_status is not null and new.kyb_status <> 'draft' then raise exception 'New businesses start as a draft'; end if;
    new.kyb_note := null; new.kyb_submitted_at := null; new.kyb_reviewed_at := null; new.kyb_reviewed_by := null;
    return new;
  end if;
  if new.status is distinct from old.status then raise exception 'Only Encirco can change a business’s status'; end if;
  if new.kyb_status is distinct from old.kyb_status
     and not (coalesce(old.kyb_status, 'draft') in ('draft', 'needs_info', 'rejected') and new.kyb_status = 'draft')
     and not (old.kyb_status is null and new.kyb_status = 'draft') then
    raise exception 'Send it for verification from the app';
  end if;
  if new.kyb_note is distinct from old.kyb_note or new.kyb_reviewed_at is distinct from old.kyb_reviewed_at
     or new.kyb_reviewed_by is distinct from old.kyb_reviewed_by or new.kyb_submitted_at is distinct from old.kyb_submitted_at then
    raise exception 'Only Encirco can change the review';
  end if;
  if old.kyb_status in ('submitted', 'approved') and (new.name is distinct from old.name or new.kind is distinct from old.kind
     or new.rc_number is distinct from old.rc_number or new.kyb is distinct from old.kyb) then
    raise exception 'This business is verified or in review, so these details are locked. Message Queen to change them.';
  end if;
  return new;
end $$;
drop trigger if exists enc_businesses_guard on public.enc_businesses;
create trigger enc_businesses_guard before insert or update on public.enc_businesses for each row execute function public.enc_businesses_guard();

-- What's still missing before a business can go for review (empty array = ready).
create or replace function public.enc_kyb_missing(b public.enc_businesses) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare miss text[] := '{}'; co boolean := b.kind <> 'business-name' and b.kind <> 'business_name'; p jsonb; need text[]; k text;
  has_doc boolean;
begin
  if coalesce(length(trim(b.name)), 0) < 2 then miss := miss || 'the registered name'; end if;
  if b.rc_number is null or b.rc_number !~ '^[0-9]{4,9}$' then miss := miss || (case when co then 'the RC number' else 'the BN number' end); end if;
  if jsonb_array_length(coalesce(b.kyb->'people', '[]')) = 0 then miss := miss || (case when co then 'at least one director' else 'the proprietor' end); end if;
  for p in select * from jsonb_array_elements(coalesce(b.kyb->'people', '[]')) loop
    if coalesce(p->>'nin', '') !~ '^[0-9]{11}$' then miss := miss || format('%s’s NIN', coalesce(p->>'name', 'a person')); end if;
    foreach k in array array['nin', 'photo'] loop
      select exists (select 1 from public.enc_documents d where d.business_id = b.id and d.kind = k and d.person = p->>'id') into has_doc;
      if not has_doc then miss := miss || format('%s’s %s', coalesce(p->>'name', 'a person'), case k when 'nin' then 'NIN slip' else 'passport photo' end); end if;
    end loop;
  end loop;
  need := case when co then array['cert', 'memart', 'tin'] else array['cert', 'status'] end;
  foreach k in array need loop
    select exists (select 1 from public.enc_documents d where d.business_id = b.id and d.kind = k and d.person is null) into has_doc;
    if not has_doc then miss := miss || (case k when 'cert' then (case when co then 'the certificate of incorporation' else 'the certificate of registration' end)
      when 'memart' then 'the MEMART' when 'tin' then 'the TIN certificate' when 'status' then 'the status report' end); end if;
  end loop;
  return to_jsonb(miss);
end $$;
revoke all on function public.enc_kyb_missing(public.enc_businesses) from public, anon, authenticated;

-- The owner sends it for review.
create or replace function public.enc_kyb_submit(p_biz uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.enc_businesses; miss jsonb; dup int;
begin
  select * into b from public.enc_businesses where id = p_biz and owner_id = (select auth.uid());
  if b.id is null then raise exception 'Business not found'; end if;
  if b.kyb_status in ('submitted', 'approved') then return jsonb_build_object('ok', true, 'status', b.kyb_status); end if;
  miss := public.enc_kyb_missing(b);
  if jsonb_array_length(miss) > 0 then return jsonb_build_object('ok', false, 'missing', miss); end if;
  select count(*) into dup from public.enc_businesses x where x.id <> b.id and x.rc_number = b.rc_number and x.owner_id <> b.owner_id and (x.kyb_status = 'approved' or x.status = 'registered');
  update public.enc_businesses set kyb_status = 'submitted', kyb_submitted_at = now(), kyb_note = null, registered = true,
    kyb = kyb || jsonb_build_object('duplicate_rc', dup > 0)
  where id = b.id returning * into b;
  perform public.enc_mail_post(jsonb_build_object('type', 'kyb', 'kind', 'submitted', 'record', jsonb_build_object('id', b.id, 'name', b.name, 'kind', b.kind, 'rc_number', b.rc_number, 'owner_id', b.owner_id, 'people', jsonb_array_length(coalesce(b.kyb->'people', '[]')), 'duplicate_rc', dup > 0)));
  return jsonb_build_object('ok', true, 'status', b.kyb_status);
end $$;
grant execute on function public.enc_kyb_submit(uuid) to authenticated;

-- Encirco reviews it: approve, ask for more, or reject. Approving links it to every product and marks its documents verified.
create or replace function public.enc_kyb_review(p_biz uuid, p_decision text, p_note text default null, p_rc text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.enc_businesses;
begin
  if not public.enc_is_staff() then raise exception 'Only Encirco can review a business'; end if;
  if p_decision not in ('approve', 'needs_info', 'reject') then raise exception 'Unknown decision'; end if;
  if p_decision <> 'approve' and coalesce(length(trim(p_note)), 0) < 5 then raise exception 'Say what the customer needs to do'; end if;
  select * into b from public.enc_businesses where id = p_biz;
  if b.id is null then raise exception 'Business not found'; end if;
  update public.enc_businesses set
    kyb_status = case p_decision when 'approve' then 'approved' when 'needs_info' then 'needs_info' else 'rejected' end,
    status = case when p_decision = 'approve' then 'registered' else status end,
    registered = case when p_decision = 'approve' then true else registered end,
    rc_number = case when p_decision = 'approve' and nullif(trim(p_rc), '') is not null then trim(p_rc) else rc_number end,
    kyb_note = nullif(trim(p_note), ''), kyb_reviewed_at = now(), kyb_reviewed_by = (select auth.uid())
  where id = b.id returning * into b;
  if p_decision = 'approve' then
    update public.enc_documents set verified = true where business_id = b.id and filing_id is null;
  end if;
  insert into public.enc_audit (actor_kind, action, ref) values ('staff', 'kyb_' || p_decision, b.name || coalesce(' · ' || b.rc_number, ''));
  perform public.enc_mail_post(jsonb_build_object('type', 'kyb', 'kind', p_decision, 'record', jsonb_build_object('id', b.id, 'name', b.name, 'kind', b.kind, 'rc_number', b.rc_number, 'owner_id', b.owner_id, 'note', b.kyb_note)));
  return jsonb_build_object('ok', true, 'status', b.kyb_status);
end $$;
grant execute on function public.enc_kyb_review(uuid, text, text, text) to authenticated;

-- For the app: what's missing on one of your businesses.
create or replace function public.enc_kyb_check(p_biz uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.enc_kyb_missing(b) from public.enc_businesses b where b.id = p_biz and (b.owner_id = (select auth.uid()) or public.enc_is_staff()) $$;
grant execute on function public.enc_kyb_check(uuid) to authenticated;

-- Applied as a second step ("business_kyb_grants"): the owner may update these columns, and the guard decides when.
grant update (kind, rc_number, kyb, kyb_status) on public.enc_businesses to authenticated;
create or replace function public.enc_businesses_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') or public.enc_is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    if new.kyb_status is not null and new.kyb_status <> 'draft' then raise exception 'New businesses start as a draft'; end if;
    new.kyb_note := null; new.kyb_submitted_at := null; new.kyb_reviewed_at := null; new.kyb_reviewed_by := null;
    return new;
  end if;
  if new.status is distinct from old.status then raise exception 'Only Encirco can change a business’s status'; end if;
  if new.kyb_status is distinct from old.kyb_status
     and not (coalesce(old.kyb_status, 'draft') in ('draft', 'needs_info', 'rejected') and new.kyb_status = 'draft') then
    raise exception 'Send it for verification from the app';
  end if;
  if new.kyb_note is distinct from old.kyb_note or new.kyb_reviewed_at is distinct from old.kyb_reviewed_at
     or new.kyb_reviewed_by is distinct from old.kyb_reviewed_by or new.kyb_submitted_at is distinct from old.kyb_submitted_at then
    raise exception 'Only Encirco can change the review';
  end if;
  if (new.kind is distinct from old.kind or new.rc_number is distinct from old.rc_number or new.kyb is distinct from old.kyb)
     and coalesce(new.kyb_status, '') not in ('draft', 'needs_info', 'rejected') then
    raise exception 'This business is verified or in review, so these details are locked. Message Queen to change them.';
  end if;
  if old.kyb_status in ('submitted', 'approved') and new.name is distinct from old.name then
    raise exception 'This business is verified or in review, so these details are locked. Message Queen to change them.';
  end if;
  return new;
end $$;
