-- Invite a director, shareholder or proprietor to fill in their own details on a registration.
-- The invited person signs in with the invited email and can only see and fill in their own entry.
-- Once they submit, they can also see a summary of the registration (names and roles, not other people's personal details).

create table if not exists public.enc_person_invites (
  id uuid primary key default gen_random_uuid(),
  filing_id uuid not null references public.enc_filings(id) on delete cascade,
  owner_id uuid not null,
  person_id text not null,
  email text not null check (length(email) <= 200),
  user_id uuid,
  status text not null default 'invited' check (status in ('invited', 'submitted', 'revoked')),
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists enc_person_invites_filing on public.enc_person_invites (filing_id);
create index if not exists enc_person_invites_email on public.enc_person_invites (lower(email));
alter table public.enc_person_invites enable row level security;
drop policy if exists "owner reads person invites" on public.enc_person_invites;
create policy "owner reads person invites" on public.enc_person_invites for select to authenticated
  using (owner_id = (select auth.uid()) or lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', '')) or (select public.enc_is_staff()));

-- The filing owner can see ID slips and signatures the invited person uploaded for this filing.
drop policy if exists "filing owner reads person documents" on public.enc_documents;
create policy "filing owner reads person documents" on public.enc_documents for select to authenticated
  using (filing_id is not null and exists (select 1 from public.enc_filings f where f.id = enc_documents.filing_id and f.owner_id = (select auth.uid())));
drop policy if exists "enc vault: filing owner reads person files" on storage.objects;
create policy "enc vault: filing owner reads person files" on storage.objects for select to authenticated
  using (bucket_id = 'enc-vault' and exists (
    select 1 from public.enc_documents d join public.enc_filings f on f.id = d.filing_id
     where d.path = storage.objects.name and f.owner_id = (select auth.uid())));

-- Owner: invite (or re-invite) one person on a filing.
create or replace function public.enc_invite_person(p_filing uuid, p_person text, p_email text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare f public.enc_filings; i int; ppl jsonb; inv uuid; em text := lower(trim(p_email)); who text; secret text; ctx jsonb;
begin
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address.'; end if;
  select * into f from public.enc_filings where id = p_filing and owner_id = (select auth.uid()) for update;
  if f.id is null then raise exception 'Filing not found'; end if;
  if f.status in ('approved', 'rejected', 'cancelled') then raise exception 'This registration is finished.'; end if;
  ppl := coalesce(f.data -> 'directors', '[]'::jsonb);
  select (ord - 1)::int into i from jsonb_array_elements(ppl) with ordinality as x(p, ord) where x.p ->> 'id' = p_person;
  if i is null then raise exception 'Add the person first.'; end if;
  if em = lower(coalesce((select email from auth.users where id = f.owner_id), '')) then raise exception 'That’s your own email. Fill in your own details instead.'; end if;
  update public.enc_person_invites set status = 'revoked' where filing_id = f.id and person_id = p_person and status = 'invited';
  insert into public.enc_person_invites (filing_id, owner_id, person_id, email) values (f.id, f.owner_id, p_person, em) returning id into inv;
  ppl := jsonb_set(ppl, array[i::text], (ppl -> i) || jsonb_build_object('email', em, 'invite', jsonb_build_object('id', inv, 'status', 'invited', 'at', now())));
  update public.enc_filings set data = jsonb_set(coalesce(data, '{}'::jsonb), '{directors}', ppl) where id = f.id;
  who := trim(coalesce(ppl -> i ->> 'first', '') || ' ' || coalesce(ppl -> i ->> 'last', ''));
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'invite', left('Invited ' || coalesce(nullif(who, ''), em) || ' to add their details', 200), em);
  select jsonb_build_object('to', em, 'name', who, 'inviter', coalesce(p.full_name, u.email), 'company', coalesce(f.data -> 'names' ->> 0, f.title), 'role', coalesce(ppl -> i ->> 'role', 'Director'),
         'kind', f.filing_slug, 'url', 'https://encir.co/dashboard/director/' || inv || '/')
    into ctx from auth.users u left join public.enc_profiles p on p.id = u.id where u.id = f.owner_id;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
      body := jsonb_build_object('type', 'person_invite', 'record', jsonb_build_object('id', inv), 'context', ctx),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'person invite email failed: %', sqlerrm; end;
  return inv;
end $$;

-- Invited person: see their own entry (and, once submitted, a summary of the registration).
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
    'summary', case when v.status = 'submitted' then jsonb_build_object(
      'names', f.data -> 'names', 'activity', f.data ->> 'activity', 'address', f.data -> 'address', 'share_capital', f.data -> 'share_capital',
      'filing_status', f.status,
      'people', (select coalesce(jsonb_agg(jsonb_build_object('name', trim(coalesce(x.p ->> 'first', '') || ' ' || coalesce(x.p ->> 'last', '')), 'role', x.p ->> 'role', 'pct', x.p -> 'pct', 'me', x.p ->> 'id' = v.person_id)), '[]'::jsonb)
                   from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p))) end);
end $$;

-- Invited person: save their own details. Only personal fields are taken; role and shareholding stay as the owner set them.
create or replace function public.enc_person_invite_submit(p_invite uuid, p_person jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v public.enc_person_invites; f public.enc_filings; ppl jsonb; i int; clean jsonb := '{}'::jsonb; k text; em text := lower(coalesce((select auth.jwt()) ->> 'email', '')); who text;
  allowed text[] := array['first','last','other','dob','gender','nationality','origin','occupation','phone','nin','house','street','city','res_state','country'];
begin
  select * into v from public.enc_person_invites where id = p_invite for update;
  if v.id is null or v.status = 'revoked' then raise exception 'This invite is no longer active.'; end if;
  if lower(v.email) <> em then raise exception 'Sign in with % to fill this in.', v.email; end if;
  select * into f from public.enc_filings where id = v.filing_id for update;
  if f.status in ('approved', 'rejected', 'cancelled') then raise exception 'This registration is finished, so details can’t change now.'; end if;
  foreach k in array allowed loop
    if p_person ? k then clean := clean || jsonb_build_object(k, left(coalesce(p_person ->> k, ''), 200)); end if;
  end loop;
  if coalesce(clean ->> 'first', '') = '' or coalesce(clean ->> 'last', '') = '' then raise exception 'Add your first name and surname.'; end if;
  if coalesce(clean ->> 'nin', '') !~ '^\d{11}$' then raise exception 'Your NIN is 11 digits.'; end if;
  ppl := coalesce(f.data -> 'directors', '[]'::jsonb);
  select (ord - 1)::int into i from jsonb_array_elements(ppl) with ordinality as x(p, ord) where x.p ->> 'id' = v.person_id;
  if i is null then raise exception 'You were removed from this registration.'; end if;
  ppl := jsonb_set(ppl, array[i::text], (ppl -> i) || clean || jsonb_build_object('filled_by', 'invitee', 'invite', jsonb_build_object('id', v.id, 'status', 'submitted', 'at', now())));
  update public.enc_filings set data = jsonb_set(coalesce(data, '{}'::jsonb), '{directors}', ppl) where id = f.id;
  update public.enc_person_invites set status = 'submitted', submitted_at = now(), user_id = (select auth.uid()) where id = v.id;
  who := trim(coalesce(clean ->> 'first', '') || ' ' || coalesce(clean ->> 'last', ''));
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'person_done', left(who || ' added their details', 200), v.email);
  return public.enc_person_invite_view(p_invite);
end $$;

-- Invited person: record an ID slip or signature they uploaded to their own folder.
create or replace function public.enc_person_invite_doc(p_invite uuid, p_kind text, p_path text, p_name text, p_size int, p_mime text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare v public.enc_person_invites; f public.enc_filings; who text; d uuid; em text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
begin
  select * into v from public.enc_person_invites where id = p_invite;
  if v.id is null or v.status = 'revoked' or lower(v.email) <> em then raise exception 'This invite is no longer active.'; end if;
  if p_kind not in ('nin', 'signature') then raise exception 'Unknown document'; end if;
  if split_part(p_path, '/', 1) <> (select auth.uid())::text then raise exception 'Upload to your own folder.'; end if;
  select * into f from public.enc_filings where id = v.filing_id;
  select trim(coalesce(x.p ->> 'first', '') || ' ' || coalesce(x.p ->> 'last', '')) into who from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p) where x.p ->> 'id' = v.person_id;
  delete from public.enc_documents where filing_id = f.id and owner_id = (select auth.uid()) and kind = p_kind;
  insert into public.enc_documents (owner_id, business_id, filing_id, folder, name, path, size_bytes, mime, kind, person)
  values ((select auth.uid()), f.business_id, f.id, 'Registration', left(coalesce(nullif(who, ''), 'Director') || ', ' || case p_kind when 'nin' then 'NIN slip' else 'signature' end, 200), p_path, p_size, left(p_mime, 100), p_kind, nullif(who, ''))
  returning id into d;
  return d;
end $$;

-- Invites waiting for the signed-in person (shown on their home screen).
create or replace function public.enc_my_person_invites()
returns jsonb language sql security definer set search_path to '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'status', v.status, 'company', coalesce(f.data -> 'names' ->> 0, f.title), 'created_at', v.created_at) order by v.created_at desc), '[]'::jsonb)
    from public.enc_person_invites v join public.enc_filings f on f.id = v.filing_id
   where lower(v.email) = lower(coalesce((select auth.jwt()) ->> 'email', '')) and v.status <> 'revoked';
$$;

revoke all on function public.enc_invite_person(uuid, text, text), public.enc_person_invite_view(uuid), public.enc_person_invite_submit(uuid, jsonb),
  public.enc_person_invite_doc(uuid, text, text, text, int, text), public.enc_my_person_invites() from public, anon;
grant execute on function public.enc_invite_person(uuid, text, text), public.enc_person_invite_view(uuid), public.enc_person_invite_submit(uuid, jsonb),
  public.enc_person_invite_doc(uuid, text, text, text, int, text), public.enc_my_person_invites() to authenticated;
