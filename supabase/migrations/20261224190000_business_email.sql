-- Business email on Delivrie (Figma V1 · 07 Business email).
-- Each Encirco account gets one Delivrie sub-account (client_id = the account's user id) holding its domains.
-- Mail is received through Delivrie's email.received webhook and kept here for good (Delivrie keeps bodies 30 days);
-- sending goes out through Delivrie from the customer's own address. Edge function: enc-mail.
--
-- Who can read what:
--   * the account owner manages every domain, mailbox and group, and reads their own mailbox, groups and
--     shared inboxes, but not another person's mailbox;
--   * a person whose mailbox is linked to their Encirco login (user_id) reads it, and any group they are in.

create table if not exists public.enc_mail_domains (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.enc_businesses(id) on delete set null,
  filing_id uuid references public.enc_filings(id) on delete set null,
  domain text not null unique check (domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9-]{2,63})+$'),
  mode text not null default 'own' check (mode in ('new', 'own')),
  status text not null default 'pending' check (status in ('pending', 'verifying', 'active', 'failed')),
  records jsonb not null default '[]',
  dlv_domain_id text,
  paid_mailboxes int not null default 0,
  billing text not null default 'yearly' check (billing in ('monthly', 'yearly')),
  signature jsonb not null default '{}',
  error text,
  checked_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists enc_mail_domains_owner on public.enc_mail_domains(owner_id);

-- Webhook signing secrets returned by Delivrie. No policies: only the service role reads this.
create table if not exists public.enc_mail_secrets (
  domain_id uuid primary key references public.enc_mail_domains(id) on delete cascade,
  webhook_id text,
  webhook_secret text
);

create table if not exists public.enc_mail_mailboxes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  domain_id uuid not null references public.enc_mail_domains(id) on delete cascade,
  local text not null check (local ~ '^[a-z0-9]([a-z0-9._-]{0,38}[a-z0-9])?$'),
  address text not null unique,
  kind text not null default 'person' check (kind in ('person', 'group')),
  name text,
  title text,
  description text,
  role text not null default 'member' check (role in ('admin', 'member')),
  user_id uuid references auth.users(id) on delete set null,
  recovery_email text,
  status text not null default 'active' check (status in ('active', 'invited', 'suspended')),
  aliases text[] not null default '{}',
  forward_to text,
  forward_keep boolean not null default true,
  ooo jsonb,
  members uuid[] not null default '{}',
  audience text not null default 'anyone' check (audience in ('anyone', 'company')),
  shared boolean not null default false,
  signature_on boolean not null default true,
  claim_code text unique,
  dlv_inbox_id text,
  app_password_at timestamptz,
  storage_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists enc_mail_mailboxes_owner on public.enc_mail_mailboxes(owner_id);
create index if not exists enc_mail_mailboxes_user on public.enc_mail_mailboxes(user_id);
create index if not exists enc_mail_mailboxes_domain on public.enc_mail_mailboxes(domain_id);

create table if not exists public.enc_mail_threads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  mailbox_id uuid not null references public.enc_mail_mailboxes(id) on delete cascade,
  subject text not null default '(no subject)',
  contact text,
  contact_name text,
  snippet text,
  folder text not null default 'inbox' check (folder in ('inbox', 'archive', 'spam', 'trash')),
  unread boolean not null default true,
  starred boolean not null default false,
  labels text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'done')),
  assigned_to uuid references public.enc_mail_mailboxes(id) on delete set null,
  has_attachments boolean not null default false,
  has_inbound boolean not null default false,
  msg_count int not null default 0,
  ai jsonb,
  last_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists enc_mail_threads_box on public.enc_mail_threads(mailbox_id, last_at desc);

create table if not exists public.enc_mail_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.enc_mail_threads(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  mailbox_id uuid not null references public.enc_mail_mailboxes(id) on delete cascade,
  direction text not null check (direction in ('in', 'out', 'note')),
  status text not null default 'sent' check (status in ('received', 'sent', 'scheduled', 'draft', 'failed', 'canceled')),
  from_addr text,
  from_name text,
  to_addrs text[] not null default '{}',
  cc text[] not null default '{}',
  bcc text[] not null default '{}',
  subject text,
  text text,
  html text,
  message_id text,
  attachments jsonb not null default '[]',
  dlv_email_id text unique,
  send_at timestamptz,
  author uuid references auth.users(id) on delete set null,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists enc_mail_messages_thread on public.enc_mail_messages(thread_id, created_at);
create index if not exists enc_mail_messages_box on public.enc_mail_messages(mailbox_id, status);

create table if not exists public.enc_mail_imports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  mailbox_id uuid not null references public.enc_mail_mailboxes(id) on delete cascade,
  source text not null check (source in ('gmail', 'yahoo', 'outlook', 'other')),
  account text not null,
  status text not null default 'queued' check (status in ('queued', 'importing', 'done', 'failed')),
  progress int not null default 0,
  total int,
  note text,
  created_at timestamptz not null default now()
);

-- Can the signed-in person read this mailbox's mail?
create or replace function public.enc_mail_can_read(p_box uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enc_mail_mailboxes m
     where m.id = p_box and m.status <> 'suspended' and (
       m.user_id = auth.uid()
       or (m.owner_id = auth.uid() and m.kind = 'group')
       or (m.kind = 'group' and exists (select 1 from public.enc_mail_mailboxes p where p.id = any(m.members) and p.user_id = auth.uid()))
     ));
$$;
revoke execute on function public.enc_mail_can_read(uuid) from public, anon;
-- Domains where the signed-in person has a mailbox (security definer, so the mailbox policy doesn't recurse).
create or replace function public.enc_mail_my_domains() returns setof uuid
language sql stable security definer set search_path = public as $$
  select domain_id from public.enc_mail_mailboxes where user_id = auth.uid();
$$;
revoke execute on function public.enc_mail_my_domains() from public, anon;
grant execute on function public.enc_mail_my_domains() to authenticated;
grant execute on function public.enc_mail_can_read(uuid) to authenticated;

alter table public.enc_mail_domains enable row level security;
alter table public.enc_mail_secrets enable row level security;
alter table public.enc_mail_mailboxes enable row level security;
alter table public.enc_mail_threads enable row level security;
alter table public.enc_mail_messages enable row level security;
alter table public.enc_mail_imports enable row level security;

drop policy if exists "mail domains: owner reads" on public.enc_mail_domains;
create policy "mail domains: owner reads" on public.enc_mail_domains for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select public.enc_mail_my_domains()));
drop policy if exists "mailboxes: owner and user read" on public.enc_mail_mailboxes;
create policy "mailboxes: owner and user read" on public.enc_mail_mailboxes for select to authenticated
  using (owner_id = (select auth.uid()) or domain_id in (select public.enc_mail_my_domains()));
drop policy if exists "threads: readers" on public.enc_mail_threads;
create policy "threads: readers" on public.enc_mail_threads for select to authenticated using (public.enc_mail_can_read(mailbox_id));
drop policy if exists "threads: readers update" on public.enc_mail_threads;
create policy "threads: readers update" on public.enc_mail_threads for update to authenticated
  using (public.enc_mail_can_read(mailbox_id)) with check (public.enc_mail_can_read(mailbox_id));
drop policy if exists "messages: readers" on public.enc_mail_messages;
create policy "messages: readers" on public.enc_mail_messages for select to authenticated
  using (public.enc_mail_can_read(mailbox_id) and (status <> 'draft' or author = (select auth.uid())));
drop policy if exists "imports: owner" on public.enc_mail_imports;
create policy "imports: owner" on public.enc_mail_imports for select to authenticated using (owner_id = (select auth.uid()));

-- Readers may only change a thread's folder, read state, star, labels, status and assignment.
create or replace function public.enc_mail_thread_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and (new.mailbox_id <> old.mailbox_id or new.owner_id <> old.owner_id
    or new.subject is distinct from old.subject or new.contact is distinct from old.contact or new.msg_count <> old.msg_count
    or new.last_at <> old.last_at or new.ai is distinct from old.ai) then
    raise exception 'You can only move, label, star, assign or mark this conversation.';
  end if;
  if new.assigned_to is not null and new.assigned_to is distinct from old.assigned_to and not exists (
    select 1 from public.enc_mail_mailboxes g join public.enc_mail_mailboxes p on p.id = new.assigned_to
     where g.id = new.mailbox_id and (p.id = any(g.members) or p.id = g.id)) then
    raise exception 'Assign it to someone in this group.';
  end if;
  return new;
end $$;
drop trigger if exists enc_mail_thread_guard on public.enc_mail_threads;
create trigger enc_mail_thread_guard before update on public.enc_mail_threads for each row execute function public.enc_mail_thread_guard();

revoke all on public.enc_mail_secrets from anon, authenticated;
revoke insert, update, delete on public.enc_mail_domains, public.enc_mail_mailboxes, public.enc_mail_messages, public.enc_mail_imports from anon, authenticated;
revoke update on public.enc_mail_threads from anon, authenticated;
grant select on public.enc_mail_domains, public.enc_mail_mailboxes, public.enc_mail_threads, public.enc_mail_messages, public.enc_mail_imports to authenticated;
grant update (folder, unread, starred, labels, status, assigned_to) on public.enc_mail_threads to authenticated;

-- Attachments live in a private bucket; enc-mail hands out short signed links.
insert into storage.buckets (id, name, public, file_size_limit) values ('mail', 'mail', false, 26214400)
  on conflict (id) do nothing;

-- One received email can land in several mailboxes (a group that isn't shared), so it is unique per mailbox.
alter table public.enc_mail_messages drop constraint if exists enc_mail_messages_dlv_email_id_key;
create unique index if not exists enc_mail_messages_dlv_box on public.enc_mail_messages(dlv_email_id, mailbox_id) where dlv_email_id is not null;
alter table public.enc_mail_mailboxes add column if not exists app_key_id text;

-- Every 10 minutes: re-check domains that aren't connected yet, and mark scheduled emails that went out.
create or replace function public.enc_mail_cron() returns void language plpgsql security definer set search_path to '' as $$
declare secret text;
begin
  if not exists (select 1 from public.enc_mail_domains where status <> 'active' or move->>'status' in ('waiting','mixed','stalled')) and not exists (select 1 from public.enc_mail_messages where status = 'scheduled' and send_at < now()) then return; end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/enc-mail', body := '{"action":"cron"}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 30000);
  exception when others then raise warning 'enc-mail cron failed: %', sqlerrm; end;
end $$;
revoke all on function public.enc_mail_cron() from public, anon, authenticated;
select cron.unschedule('enc-mail-check') where exists (select 1 from cron.job where jobname = 'enc-mail-check');
select cron.schedule('enc-mail-check', '*/10 * * * *', 'select public.enc_mail_cron()');

-- Easier setup: where the domain's DNS is hosted and who gets its mail today (enc-mail dns_host), and moving mail
-- over from another provider (Delivrie receiving_move).
alter table public.enc_mail_domains add column if not exists dns jsonb;
alter table public.enc_mail_domains add column if not exists move jsonb;

-- The same read rule for enc-mail acting for a customer signed in through Encirco's MCP (service role only).
create or replace function public.enc_mail_can_read_as(p_box uuid, p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enc_mail_mailboxes m
     where m.id = p_box and m.status <> 'suspended' and (
       m.user_id = p_uid
       or (m.owner_id = p_uid and m.kind = 'group')
       or (m.kind = 'group' and exists (select 1 from public.enc_mail_mailboxes p where p.id = any(m.members) and p.user_id = p_uid))
     ));
$$;
revoke execute on function public.enc_mail_can_read_as(uuid, uuid) from public, anon, authenticated;
grant execute on function public.enc_mail_can_read_as(uuid, uuid) to service_role;
