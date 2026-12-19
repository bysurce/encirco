-- Encirco API v1: partners embed incorporation in their own product.
-- Filings created through the API belong to the partner (partner_id) and are owned by the partner's owner account,
-- so the existing admin console, queues, queries and emails work on them unchanged.

alter table public.enc_filings add column if not exists partner_id uuid references public.enc_partners(id) on delete set null;
alter table public.enc_filings add column if not exists external_ref text check (length(external_ref) <= 120);
alter table public.enc_filings add column if not exists livemode boolean not null default true;
alter table public.enc_filings add column if not exists metadata jsonb not null default '{}'::jsonb check (pg_column_size(metadata) < 8000);
create index if not exists enc_filings_partner on public.enc_filings (partner_id, livemode, created_at desc) where partner_id is not null;
create unique index if not exists enc_filings_partner_ref on public.enc_filings (partner_id, livemode, external_ref) where partner_id is not null and external_ref is not null;
alter table public.enc_filings drop constraint if exists enc_filings_payment_method_check;
alter table public.enc_filings add constraint enc_filings_payment_method_check check (payment_method = any (array['wallet', 'card', 'transfer', 'partner']));

alter table public.enc_businesses add column if not exists partner_id uuid references public.enc_partners(id) on delete set null;

-- Partners read the filings they created through the API (partner portal).
drop policy if exists "partner reads api filings" on public.enc_filings;
create policy "partner reads api filings" on public.enc_filings for select to authenticated
  using (partner_id is not null and partner_id in (select public.enc_partner_ids()));

-- Webhook signing secrets (shown once in the partner portal; used to sign every delivery).
alter table public.enc_webhooks add column if not exists secret text not null default ('whsec_' || encode(extensions.gen_random_bytes(24), 'hex'));
alter table public.enc_webhooks add column if not exists livemode boolean not null default true;
alter table public.enc_webhook_deliveries add column if not exists attempt int not null default 1;
alter table public.enc_webhook_deliveries add column if not exists event_id text;

-- Every API request, for the partner's usage page and support.
create table if not exists public.enc_api_requests (
  id bigint generated always as identity primary key,
  request_id text not null,
  partner_id uuid not null references public.enc_partners(id) on delete cascade,
  key_id uuid references public.enc_api_keys(id) on delete set null,
  livemode boolean not null,
  method text not null,
  path text not null check (length(path) <= 300),
  status int not null,
  duration_ms int,
  error_code text,
  at timestamptz not null default now()
);
create index if not exists enc_api_requests_partner on public.enc_api_requests (partner_id, at desc);
create index if not exists enc_api_requests_key on public.enc_api_requests (key_id, at desc);
alter table public.enc_api_requests enable row level security;
drop policy if exists "partner reads api requests" on public.enc_api_requests;
create policy "partner reads api requests" on public.enc_api_requests for select to authenticated
  using (partner_id in (select public.enc_partner_ids()) or (select public.enc_is_staff()));

-- Idempotency: the same Idempotency-Key replays the first response for 24 hours.
create table if not exists public.enc_api_idempotency (
  partner_id uuid not null references public.enc_partners(id) on delete cascade,
  livemode boolean not null,
  key text not null check (length(key) <= 255),
  method text not null,
  path text not null,
  status int not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (partner_id, livemode, key)
);
alter table public.enc_api_idempotency enable row level security;

-- Events for partner webhooks: a filing changes status or payment, a query is raised, a person submits.
create or replace function public.enc_api_emit(p_type text, p_filing uuid, p_extra jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare secret text;
begin
  if not exists (select 1 from public.enc_filings where id = p_filing and partner_id is not null) then return; end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/api/internal/events',
      body := jsonb_build_object('type', p_type, 'filing_id', p_filing, 'extra', p_extra),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'api event failed: %', sqlerrm; end;
end $$;
revoke all on function public.enc_api_emit(text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.enc_api_filing_events()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.partner_id is null then return new; end if;
  if new.status is distinct from old.status then
    perform public.enc_api_emit('incorporation.' || case new.status when 'in_review' then 'filed' when 'query' then 'query_raised' else new.status end, new.id, jsonb_build_object('previous_status', old.status));
  end if;
  if new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
    perform public.enc_api_emit('incorporation.paid', new.id, '{}'::jsonb);
  end if;
  if new.registry_ref is distinct from old.registry_ref and new.registry_ref is not null and new.status = old.status then
    perform public.enc_api_emit('incorporation.updated', new.id, '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists enc_api_filing_events on public.enc_filings;
create trigger enc_api_filing_events after update of status, payment_status, registry_ref on public.enc_filings for each row execute function public.enc_api_filing_events();

create or replace function public.enc_api_query_events()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if tg_op = 'INSERT' then perform public.enc_api_emit('query.created', new.filing_id, jsonb_build_object('query_id', new.id));
  elsif new.status is distinct from old.status then perform public.enc_api_emit('query.' || new.status, new.filing_id, jsonb_build_object('query_id', new.id)); end if;
  return new;
end $$;
drop trigger if exists enc_api_query_events on public.enc_filing_queries;
create trigger enc_api_query_events after insert or update of status on public.enc_filing_queries for each row execute function public.enc_api_query_events();

create or replace function public.enc_api_invite_events()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.status = 'submitted' and old.status is distinct from 'submitted' then
    perform public.enc_api_emit('person.submitted', new.filing_id, jsonb_build_object('person_id', new.person_id));
  end if;
  return new;
end $$;
drop trigger if exists enc_api_invite_events on public.enc_person_invites;
create trigger enc_api_invite_events after update of status on public.enc_person_invites for each row execute function public.enc_api_invite_events();

-- Clean-up helper the API calls now and then.
create or replace function public.enc_api_housekeeping()
returns void language sql security definer set search_path to '' as $$
  delete from public.enc_api_idempotency where created_at < now() - interval '24 hours';
  delete from public.enc_api_requests where at < now() - interval '90 days';
$$;
revoke all on function public.enc_api_housekeeping() from public, anon, authenticated;
