-- Sign in with Encirco (OAuth 2.1 + PKCE) for the MCP server and the API, so any Encirco customer can connect
-- Claude to their own account. Tokens act as that customer: registrations land in their dashboard and they pay on encir.co.

create table if not exists public.enc_oauth_clients (
  client_id text primary key,
  client_secret_hash text,
  name text not null default 'App',
  redirect_uris text[] not null,
  created_at timestamptz not null default now()
);
create table if not exists public.enc_oauth_codes (
  code_hash text primary key,
  client_id text not null references public.enc_oauth_clients(client_id) on delete cascade,
  user_id uuid not null,
  redirect_uri text not null,
  code_challenge text not null,
  scope text,
  resource text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.enc_oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  kind text not null check (kind in ('access', 'refresh')),
  client_id text not null references public.enc_oauth_clients(client_id) on delete cascade,
  user_id uuid not null,
  scope text,
  family uuid not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists enc_oauth_tokens_user on public.enc_oauth_tokens (user_id);
create index if not exists enc_oauth_tokens_family on public.enc_oauth_tokens (family);
alter table public.enc_oauth_clients enable row level security;
alter table public.enc_oauth_codes enable row level security;
alter table public.enc_oauth_tokens enable row level security;
-- People can see and revoke their own connections; codes and secrets stay server-side.
drop policy if exists enc_oauth_tokens_own on public.enc_oauth_tokens;
create policy enc_oauth_tokens_own on public.enc_oauth_tokens for select to authenticated using (user_id = (select auth.uid()));

-- Consent page: is this client and redirect known? Returns the app's name, or null.
create or replace function public.enc_oauth_client_info(p_client text, p_redirect text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', c.name) from public.enc_oauth_clients c where c.client_id = p_client and p_redirect = any (c.redirect_uris)
$$;
grant execute on function public.enc_oauth_client_info(text, text) to anon, authenticated;

-- Consent page, after the signed-in person clicks Allow: a one-time code (5 minutes) bound to their PKCE challenge.
create or replace function public.enc_oauth_issue_code(p_client text, p_redirect text, p_challenge text, p_scope text, p_resource text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); code text;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from public.enc_oauth_clients where client_id = p_client and p_redirect = any (redirect_uris)) then raise exception 'Unknown app or redirect'; end if;
  if coalesce(p_challenge, '') !~ '^[A-Za-z0-9_-]{43,128}$' then raise exception 'Missing PKCE challenge'; end if;
  code := 'encc_' || translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  insert into public.enc_oauth_codes (code_hash, client_id, user_id, redirect_uri, code_challenge, scope, resource, expires_at)
  values (encode(extensions.digest(code, 'sha256'), 'hex'), p_client, me, p_redirect, p_challenge, left(p_scope, 200), left(p_resource, 300), now() + interval '5 minutes');
  return code;
end $$;
revoke all on function public.enc_oauth_issue_code(text, text, text, text, text) from public, anon;
grant execute on function public.enc_oauth_issue_code(text, text, text, text, text) to authenticated;

-- Disconnect: revoke every token a person gave an app.
create or replace function public.enc_oauth_disconnect(p_client text)
returns int language sql security definer set search_path = '' as $$
  with u as (update public.enc_oauth_tokens set revoked_at = now() where user_id = (select auth.uid()) and client_id = p_client and revoked_at is null returning 1)
  select count(*)::int from u
$$;
revoke all on function public.enc_oauth_disconnect(text) from public, anon;
grant execute on function public.enc_oauth_disconnect(text) to authenticated;

-- API logging also works for signed-in customers (no partner). Idempotency stays partner-only.
alter table public.enc_api_requests alter column partner_id drop not null;
alter table public.enc_api_requests add column if not exists user_id uuid;
create index if not exists enc_api_requests_user_at on public.enc_api_requests (user_id, at desc) where user_id is not null;

-- Customer versions of the partner-only helpers (service role only; the API checks the token first).
create or replace function public.enc_api_invite_person_c(p_owner uuid, p_filing uuid, p_person text, p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare f public.enc_filings; i int; ppl jsonb; inv uuid; em text := lower(trim(p_email)); who text; secret text; ctx jsonb; inviter text;
begin
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email'; end if;
  select * into f from public.enc_filings where id = p_filing and owner_id = p_owner and partner_id is null for update;
  if f.id is null then raise exception 'not_found'; end if;
  ppl := coalesce(f.data -> 'directors', '[]'::jsonb);
  select (ord - 1)::int into i from jsonb_array_elements(ppl) with ordinality as x(p, ord) where x.p ->> 'id' = p_person;
  if i is null then raise exception 'person_not_found'; end if;
  update public.enc_person_invites set status = 'revoked' where filing_id = f.id and person_id = p_person and status = 'invited';
  insert into public.enc_person_invites (filing_id, owner_id, person_id, email) values (f.id, f.owner_id, p_person, em) returning id into inv;
  ppl := jsonb_set(ppl, array[i::text], (ppl -> i) || jsonb_build_object('email', em, 'invite', jsonb_build_object('id', inv, 'status', 'invited', 'at', now())));
  update public.enc_filings set data = jsonb_set(coalesce(data, '{}'::jsonb), '{directors}', ppl) where id = f.id;
  who := trim(coalesce(ppl -> i ->> 'first', '') || ' ' || coalesce(ppl -> i ->> 'last', ''));
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'invite', left('Invited ' || coalesce(nullif(who, ''), em) || ' to add their details', 200), em);
  select coalesce(nullif(full_name, ''), 'Your co-founder') into inviter from public.enc_profiles where id = p_owner;
  ctx := jsonb_build_object('to', em, 'name', who, 'inviter', coalesce(inviter, 'Your co-founder'), 'company', coalesce(f.data -> 'names' ->> 0, f.title),
    'role', coalesce(ppl -> i ->> 'role', 'Director'), 'kind', f.filing_slug, 'url', 'https://encir.co/dashboard/director/' || inv || '/');
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
      body := jsonb_build_object('type', 'person_invite', 'record', jsonb_build_object('id', inv), 'context', ctx),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'person invite email failed: %', sqlerrm; end;
  return inv;
end $$;
revoke all on function public.enc_api_invite_person_c(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.enc_api_invite_person_c(uuid, uuid, text, text) to service_role;

create or replace function public.enc_api_answer_query_c(p_owner uuid, p_query uuid, p_text text, p_doc uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.enc_filing_queries; f public.enc_filings; left_open int;
begin
  select * into q from public.enc_filing_queries where id = p_query for update;
  if q.id is null then raise exception 'not_found'; end if;
  select * into f from public.enc_filings where id = q.filing_id and owner_id = p_owner and partner_id is null for update;
  if f.id is null then raise exception 'not_found'; end if;
  if q.status <> 'open' then raise exception 'query_not_open'; end if;
  if q.need = 'upload' and p_doc is null then raise exception 'document_required'; end if;
  if q.need = 'text' and coalesce(trim(p_text), '') = '' then raise exception 'text_required'; end if;
  if p_doc is not null and not exists (select 1 from public.enc_documents d where d.id = p_doc and d.filing_id = f.id) then raise exception 'document_not_found'; end if;
  if coalesce(trim(p_text), '') <> '' then update public.enc_filings set data = public.enc_query_apply(coalesce(data, '{}'::jsonb), q, left(trim(p_text), 500)) where id = f.id; end if;
  update public.enc_filing_queries set status = 'answered', answer_text = nullif(left(trim(coalesce(p_text, '')), 1000), ''), answer_doc = p_doc, answered_at = now() where id = q.id;
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'query_reply', left('Answered: ' || q.label, 200), left(coalesce(nullif(trim(p_text), ''), 'Uploaded a document'), 2000));
  select count(*) into left_open from public.enc_filing_queries where filing_id = f.id and status = 'open';
  return jsonb_build_object('open', left_open);
end $$;
revoke all on function public.enc_api_answer_query_c(uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.enc_api_answer_query_c(uuid, uuid, text, uuid) to service_role;
