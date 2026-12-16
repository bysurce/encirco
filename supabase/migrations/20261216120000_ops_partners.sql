-- Encirco 2027 · Admin console second part (AD12, AD15–AD20) and Partner portal (PP1–PP7).
-- Applied to the live database on 2026-12-16 with the owner's approval (migration name ops_partners).
-- Staff helpers already exist: enc_is_staff(), enc_is_admin().

-- ---------- Partners (banks, resellers, developers) ----------
create table if not exists public.enc_partners (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bank','reseller','developer')),
  name text not null,
  slug text unique not null,
  logo_url text,
  status text not null default 'active' check (status in ('invited','active','paused')),
  contact_email text,
  commission_pct numeric(5,2),          -- resellers
  sla_hours int default 48,             -- banks: time to open an account request
  created_at timestamptz not null default now()
);
create table if not exists public.enc_partner_members (
  partner_id uuid not null references public.enc_partners(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text, role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (partner_id, user_id)
);
create or replace function public.enc_partner_ids() returns setof uuid language sql stable security definer set search_path = public as
$$ select partner_id from public.enc_partner_members where user_id = (select auth.uid()) $$;

-- ---------- Handoffs: a case passed to a partner (bank account request, referral, …) ----------
create table if not exists public.enc_handoffs (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('HO-' || lpad((floor(random()*9000)+1000)::text, 4, '0')),
  partner_id uuid not null references public.enc_partners(id),
  business_id uuid references public.enc_businesses(id),
  filing_id uuid references public.enc_filings(id),
  kind text not null default 'bank_account',   -- bank_account | referral | api
  status text not null default 'sent' check (status in ('sent','opened','in_progress','needs_info','done','declined')),
  summary text, data jsonb not null default '{}', -- KYC pack index, product asked for, etc.
  due_at timestamptz, assignee uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.enc_handoff_events (
  id bigint generated always as identity primary key,
  handoff_id uuid not null references public.enc_handoffs(id) on delete cascade,
  actor_kind text not null check (actor_kind in ('staff','partner','system')),
  actor_name text, title text not null, detail text,
  at timestamptz not null default now()
);
create table if not exists public.enc_partner_commissions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.enc_partners(id),
  business_id uuid references public.enc_businesses(id), filing_id uuid references public.enc_filings(id),
  description text, amount_ngn bigint not null default 0,
  status text not null default 'pending' check (status in ('pending','approved','paid')),
  paid_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.enc_api_keys (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid references public.enc_partners(id) on delete cascade,
  name text not null, prefix text not null,    -- e.g. enc_live_3f9a… shown once; only a hash is stored
  key_hash text not null, env text not null default 'live' check (env in ('live','test')),
  scopes text[] not null default '{}', last_used_at timestamptz, created_at timestamptz not null default now(), revoked_at timestamptz
);
create table if not exists public.enc_webhooks (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid references public.enc_partners(id) on delete cascade,
  url text not null, events text[] not null default '{}', active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.enc_webhook_deliveries (
  id bigint generated always as identity primary key,
  webhook_id uuid not null references public.enc_webhooks(id) on delete cascade,
  event text not null, status_code int, duration_ms int, payload jsonb, at timestamptz not null default now()
);

-- ---------- Communications ----------
create table if not exists public.enc_email_log (
  id bigint generated always as identity primary key,
  to_email text not null, template text not null, subject text,
  status text not null default 'sent' check (status in ('queued','sent','delivered','opened','clicked','bounced','failed')),
  user_id uuid, filing_id uuid, provider_id text, at timestamptz not null default now()
);
create table if not exists public.enc_automations (
  id uuid primary key default gen_random_uuid(),
  name text not null, trigger text not null, action text not null, channel text not null default 'email',
  active boolean not null default true, runs int not null default 0, last_run_at timestamptz,
  created_at timestamptz not null default now()
);
-- ---------- CX ----------
create table if not exists public.enc_feedback (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(), business_id uuid, filing_id uuid,
  score int check (score between 0 and 10), comment text, topic text,
  status text not null default 'new' check (status in ('new','callback','closed')),
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.enc_partners enable row level security;
alter table public.enc_partner_members enable row level security;
alter table public.enc_handoffs enable row level security;
alter table public.enc_handoff_events enable row level security;
alter table public.enc_partner_commissions enable row level security;
alter table public.enc_api_keys enable row level security;
alter table public.enc_webhooks enable row level security;
alter table public.enc_webhook_deliveries enable row level security;
alter table public.enc_email_log enable row level security;
alter table public.enc_automations enable row level security;
alter table public.enc_feedback enable row level security;

create policy "staff all partners" on public.enc_partners for all to authenticated using (enc_is_staff()) with check (enc_is_admin());
create policy "member read own partner" on public.enc_partners for select to authenticated using (id in (select enc_partner_ids()));
create policy "staff all members" on public.enc_partner_members for all to authenticated using (enc_is_staff()) with check (enc_is_admin());
create policy "member read self" on public.enc_partner_members for select to authenticated using (user_id = (select auth.uid()));
create policy "staff all handoffs" on public.enc_handoffs for all to authenticated using (enc_is_staff()) with check (enc_is_staff());
create policy "partner read handoffs" on public.enc_handoffs for select to authenticated using (partner_id in (select enc_partner_ids()));
create policy "partner update handoffs" on public.enc_handoffs for update to authenticated using (partner_id in (select enc_partner_ids())) with check (partner_id in (select enc_partner_ids()));
create policy "staff all handoff events" on public.enc_handoff_events for all to authenticated using (enc_is_staff()) with check (enc_is_staff());
create policy "partner read handoff events" on public.enc_handoff_events for select to authenticated using (handoff_id in (select id from public.enc_handoffs where partner_id in (select enc_partner_ids())));
create policy "partner add handoff events" on public.enc_handoff_events for insert to authenticated with check (actor_kind = 'partner' and handoff_id in (select id from public.enc_handoffs where partner_id in (select enc_partner_ids())));
create policy "staff all commissions" on public.enc_partner_commissions for all to authenticated using (enc_is_staff()) with check (enc_is_admin());
create policy "partner read commissions" on public.enc_partner_commissions for select to authenticated using (partner_id in (select enc_partner_ids()));
create policy "staff read keys" on public.enc_api_keys for select to authenticated using (enc_is_staff());
create policy "admin manage keys" on public.enc_api_keys for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "partner own keys" on public.enc_api_keys for all to authenticated using (partner_id in (select enc_partner_ids())) with check (partner_id in (select enc_partner_ids()));
create policy "staff read webhooks" on public.enc_webhooks for select to authenticated using (enc_is_staff());
create policy "admin manage webhooks" on public.enc_webhooks for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "partner own webhooks" on public.enc_webhooks for all to authenticated using (partner_id in (select enc_partner_ids())) with check (partner_id in (select enc_partner_ids()));
create policy "staff read deliveries" on public.enc_webhook_deliveries for select to authenticated using (enc_is_staff());
create policy "partner read deliveries" on public.enc_webhook_deliveries for select to authenticated using (webhook_id in (select id from public.enc_webhooks where partner_id in (select enc_partner_ids())));
create policy "staff read email log" on public.enc_email_log for select to authenticated using (enc_is_staff());
create policy "staff all automations" on public.enc_automations for all to authenticated using (enc_is_staff()) with check (enc_is_admin());
create policy "staff all feedback" on public.enc_feedback for all to authenticated using (enc_is_staff()) with check (enc_is_staff());
create policy "customer send feedback" on public.enc_feedback for insert to authenticated with check (user_id = (select auth.uid()));

-- ---------- Website & CMS (AD19) and platform switches (AD12): admins edit public content ----------
create policy "admin write settings" on public.enc_site_settings for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "staff read posts" on public.enc_posts for select to authenticated using (enc_is_staff());
create policy "admin write posts" on public.enc_posts for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "staff read faqs" on public.enc_faqs for select to authenticated using (enc_is_staff());
create policy "admin write faqs" on public.enc_faqs for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "staff read plans" on public.enc_plans for select to authenticated using (enc_is_staff());
create policy "admin write plans" on public.enc_plans for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "staff read reviews" on public.enc_reviews for select to authenticated using (enc_is_staff());
create policy "admin write reviews" on public.enc_reviews for all to authenticated using (enc_is_admin()) with check (enc_is_admin());
create policy "staff read contact requests" on public.enc_contact_requests for select to authenticated using (enc_is_staff());
create policy "staff update contact requests" on public.enc_contact_requests for update to authenticated using (enc_is_staff()) with check (enc_is_staff());
create policy "staff read subscribers" on public.enc_newsletter_subscribers for select to authenticated using (enc_is_staff());
