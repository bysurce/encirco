-- Field-level queries: the Encirco team can query any part of a registration (a field, a person's detail,
-- a document). The owner answers by typing or uploading; an invited person answers queries on their own entry.

create table if not exists public.enc_filing_queries (
  id uuid primary key default gen_random_uuid(),
  filing_id uuid not null references public.enc_filings(id) on delete cascade,
  section text not null check (section in ('name', 'details', 'person', 'witness', 'secretary', 'document', 'other')),
  field text not null check (length(field) <= 40),
  label text not null check (length(label) <= 120),
  person_id text,
  message text not null check (length(message) between 3 and 1000),
  need text not null default 'text' check (need in ('text', 'upload')),
  status text not null default 'open' check (status in ('open', 'answered', 'resolved')),
  answer_text text check (length(answer_text) <= 1000),
  answer_doc uuid,
  answered_by uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  resolved_at timestamptz
);
create index if not exists enc_filing_queries_filing on public.enc_filing_queries (filing_id, status);
alter table public.enc_filing_queries enable row level security;
drop policy if exists "read filing queries" on public.enc_filing_queries;
create policy "read filing queries" on public.enc_filing_queries for select to authenticated using (
  (select public.enc_is_staff())
  or exists (select 1 from public.enc_filings f where f.id = filing_id and f.owner_id = (select auth.uid()))
  or exists (select 1 from public.enc_person_invites v where v.filing_id = enc_filing_queries.filing_id and v.person_id = enc_filing_queries.person_id
               and v.status <> 'revoked' and lower(v.email) = lower(coalesce((select auth.jwt()) ->> 'email', '')))
);

-- Where a typed answer goes in the filing data.
create or replace function public.enc_query_apply(d jsonb, q public.enc_filing_queries, val text)
returns jsonb language plpgsql immutable set search_path to '' as $$
declare i int; ppl jsonb;
begin
  if q.section = 'name' and q.field in ('n1', 'n2') then
    return jsonb_set(d, '{names}', case when q.field = 'n1' then jsonb_set(coalesce(d -> 'names', '[]'::jsonb), '{0}', to_jsonb(val), true)
                                         else jsonb_set(coalesce(d -> 'names', '[""]'::jsonb), '{1}', to_jsonb(val), true) end);
  elsif q.section = 'details' and q.field in ('activity', 'description', 'email', 'phone') then
    return jsonb_set(d, array[q.field], to_jsonb(val));
  elsif q.section = 'details' and q.field in ('street', 'state') then
    return jsonb_set(d, '{address}', coalesce(d -> 'address', '{}'::jsonb) || jsonb_build_object(q.field, val));
  elsif q.section = 'person' and q.person_id is not null and q.field in ('first','last','other','dob','gender','nationality','origin','occupation','phone','email','nin','house','street','city','res_state','country') then
    ppl := coalesce(d -> 'directors', '[]'::jsonb);
    select (ord - 1)::int into i from jsonb_array_elements(ppl) with ordinality x(p, ord) where x.p ->> 'id' = q.person_id;
    if i is null then return d; end if;
    return jsonb_set(d, array['directors', i::text, q.field], to_jsonb(val));
  elsif q.section = 'witness' and q.field in ('name', 'phone', 'email', 'address', 'occupation') then
    return jsonb_set(d, '{witness}', coalesce(d -> 'witness', '{}'::jsonb) || jsonb_build_object(q.field, val));
  end if;
  return d;
end $$;

-- Staff: raise a query on one part of a filing.
create or replace function public.enc_raise_field_query(p_filing uuid, p_section text, p_field text, p_label text, p_person text, p_message text, p_need text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare f public.enc_filings; q uuid; n int; who text;
begin
  if not public.enc_is_staff() then raise exception 'Only the Encirco team can raise queries.'; end if;
  select * into f from public.enc_filings where id = p_filing for update;
  if f.id is null then raise exception 'Filing not found'; end if;
  insert into public.enc_filing_queries (filing_id, section, field, label, person_id, message, need, created_by)
  values (f.id, p_section, p_field, left(p_label, 120), nullif(p_person, ''), p_message, coalesce(nullif(p_need, ''), 'text'), (select auth.uid())) returning id into q;
  select count(*) into n from public.enc_filing_queries where filing_id = f.id and status = 'open';
  update public.enc_filings set status = case when status = 'draft' then status else 'query' end,
    query_text = left(case when n > 1 then n || ' things need fixing. The first: ' else '' end || p_label || ': ' || p_message, 1000) where id = f.id;
  insert into public.enc_filing_events (filing_id, kind, title, detail, actor) values (f.id, 'query', left('Query on ' || p_label, 200), left(p_message, 2000), 'Queen');
  return q;
end $$;

-- Owner (any query) or invited person (queries on their own entry): answer by typing or with an uploaded document.
create or replace function public.enc_answer_field_query(p_query uuid, p_text text, p_doc uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare q public.enc_filing_queries; f public.enc_filings; em text := lower(coalesce((select auth.jwt()) ->> 'email', '')); ok boolean; left_open int;
begin
  select * into q from public.enc_filing_queries where id = p_query for update;
  if q.id is null or q.status <> 'open' then raise exception 'This query is already answered.'; end if;
  select * into f from public.enc_filings where id = q.filing_id for update;
  ok := f.owner_id = (select auth.uid()) or exists (select 1 from public.enc_person_invites v where v.filing_id = f.id and v.person_id = q.person_id and v.status <> 'revoked' and lower(v.email) = em);
  if not ok then raise exception 'You can’t answer this query.'; end if;
  if q.need = 'upload' and p_doc is null then raise exception 'Upload the document to answer this.'; end if;
  if q.need = 'text' and coalesce(trim(p_text), '') = '' then raise exception 'Type the corrected information.'; end if;
  if p_doc is not null and not exists (select 1 from public.enc_documents d where d.id = p_doc and d.owner_id = (select auth.uid())) then raise exception 'Upload not found'; end if;
  if p_doc is not null then update public.enc_documents set filing_id = f.id, business_id = coalesce(business_id, f.business_id) where id = p_doc; end if;
  if coalesce(trim(p_text), '') <> '' then update public.enc_filings set data = public.enc_query_apply(coalesce(data, '{}'::jsonb), q, left(trim(p_text), 500)) where id = f.id; end if;
  update public.enc_filing_queries set status = 'answered', answer_text = nullif(left(trim(coalesce(p_text, '')), 1000), ''), answer_doc = p_doc, answered_by = (select auth.uid()), answered_at = now() where id = q.id;
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'query_reply', left('Answered: ' || q.label, 200), left(coalesce(nullif(trim(p_text), ''), 'Uploaded a document'), 2000));
  select count(*) into left_open from public.enc_filing_queries where filing_id = f.id and status = 'open';
  return jsonb_build_object('open', left_open);
end $$;

create or replace function public.enc_resolve_field_query(p_query uuid, p_reopen text)
returns void language plpgsql security definer set search_path to '' as $$
declare q public.enc_filing_queries;
begin
  if not public.enc_is_staff() then raise exception 'Only the Encirco team can do this.'; end if;
  select * into q from public.enc_filing_queries where id = p_query;
  if coalesce(p_reopen, '') <> '' then
    update public.enc_filing_queries set status = 'open', message = left(p_reopen, 1000), answered_at = null where id = p_query;
    insert into public.enc_filing_events (filing_id, kind, title, detail, actor) values (q.filing_id, 'query', left('Still needs fixing: ' || q.label, 200), left(p_reopen, 2000), 'Queen');
  else
    update public.enc_filing_queries set status = 'resolved', resolved_at = now() where id = p_query;
  end if;
end $$;

-- The invited person's view now also shows progress and their open queries.
create or replace function public.enc_person_invite_view(p_invite uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v public.enc_person_invites; f public.enc_filings; me jsonb; em text := lower(coalesce((select auth.jwt()) ->> 'email', '')); owner_name text;
begin
  select * into v from public.enc_person_invites where id = p_invite;
  if v.id is null or v.status = 'revoked' then raise exception 'This invite is no longer active. Ask the person who invited you to send a new one.'; end if;
  if lower(v.email) <> em then raise exception 'This invite was sent to %. Sign in with that email to open it.', v.email; end if;
  if v.user_id is null then update public.enc_person_invites set user_id = (select auth.uid()) where id = v.id; end if;
  select * into f from public.enc_filings where id = v.filing_id;
  select x.p into me from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p) where x.p ->> 'id' = v.person_id;
  select coalesce(p.full_name, u.email) into owner_name from auth.users u left join public.enc_profiles p on p.id = u.id where u.id = f.owner_id;
  return jsonb_build_object(
    'id', v.id, 'status', v.status, 'email', v.email, 'submitted_at', v.submitted_at, 'inviter', owner_name,
    'kind', f.filing_slug, 'company', coalesce(f.data -> 'names' ->> 0, f.title), 'me', coalesce(me, '{}'::jsonb) - 'invite',
    'progress', jsonb_build_object('filing_status', f.status, 'payment_status', f.payment_status, 'submitted_at', f.submitted_at, 'rc_number', f.rc_number,
       'people_total', jsonb_array_length(coalesce(f.data -> 'directors', '[]'::jsonb)),
       'people_in', (select count(*) from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p)
                      where coalesce(x.p -> 'invite' ->> 'status', 'none') <> 'invited')),
    'queries', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'label', q.label, 'field', q.field, 'message', q.message, 'need', q.need, 'status', q.status) order by q.created_at), '[]'::jsonb)
                  from public.enc_filing_queries q where q.filing_id = f.id and q.person_id = v.person_id and q.status = 'open'),
    'summary', case when v.status = 'submitted' then jsonb_build_object(
      'names', f.data -> 'names', 'activity', f.data ->> 'activity', 'address', f.data -> 'address', 'share_capital', f.data -> 'share_capital',
      'filing_status', f.status,
      'people', (select coalesce(jsonb_agg(jsonb_build_object('name', trim(coalesce(x.p ->> 'first', '') || ' ' || coalesce(x.p ->> 'last', '')), 'role', x.p ->> 'role', 'pct', x.p -> 'pct',
                   'me', x.p ->> 'id' = v.person_id, 'state', coalesce(x.p -> 'invite' ->> 'status', 'in'))), '[]'::jsonb)
                   from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p))) end);
end $$;

-- Invited person can upload a document to answer a query on their entry (kind 'query').
create or replace function public.enc_person_invite_doc(p_invite uuid, p_kind text, p_path text, p_name text, p_size int, p_mime text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare v public.enc_person_invites; f public.enc_filings; who text; d uuid; em text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
begin
  select * into v from public.enc_person_invites where id = p_invite;
  if v.id is null or v.status = 'revoked' or lower(v.email) <> em then raise exception 'This invite is no longer active.'; end if;
  if p_kind not in ('nin', 'signature', 'query') then raise exception 'Unknown document'; end if;
  if split_part(p_path, '/', 1) <> (select auth.uid())::text then raise exception 'Upload to your own folder.'; end if;
  select * into f from public.enc_filings where id = v.filing_id;
  select trim(coalesce(x.p ->> 'first', '') || ' ' || coalesce(x.p ->> 'last', '')) into who from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p) where x.p ->> 'id' = v.person_id;
  if p_kind <> 'query' then delete from public.enc_documents where filing_id = f.id and owner_id = (select auth.uid()) and kind = p_kind; end if;
  insert into public.enc_documents (owner_id, business_id, filing_id, folder, name, path, size_bytes, mime, kind, person)
  values ((select auth.uid()), f.business_id, f.id, 'Registration', left(coalesce(nullif(who, ''), 'Director') || ', ' || case p_kind when 'nin' then 'NIN slip' when 'signature' then 'signature' else coalesce(nullif(p_name, ''), 'document') end, 200), p_path, p_size, left(p_mime, 100), case when p_kind = 'query' then 'other' else p_kind end, nullif(who, ''))
  returning id into d;
  return d;
end $$;

revoke all on function public.enc_raise_field_query(uuid, text, text, text, text, text, text), public.enc_answer_field_query(uuid, text, uuid), public.enc_resolve_field_query(uuid, text) from public, anon;
grant execute on function public.enc_raise_field_query(uuid, text, text, text, text, text, text), public.enc_answer_field_query(uuid, text, uuid), public.enc_resolve_field_query(uuid, text) to authenticated;
revoke all on function public.enc_query_apply(jsonb, public.enc_filing_queries, text) from public, anon, authenticated;
