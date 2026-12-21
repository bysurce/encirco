-- Newsletter: staff write an issue in the admin, send themselves a test, then send it to every subscriber.
-- Sending happens in the encirco-email function (from Queen). Every issue carries a one-click unsubscribe link.

alter table public.enc_newsletter_subscribers
  add column if not exists unsub_token uuid not null default gen_random_uuid(),
  add column if not exists unsubscribed_at timestamptz;
create unique index if not exists enc_newsletter_subscribers_unsub_token on public.enc_newsletter_subscribers (unsub_token);

create table if not exists public.enc_newsletters (
  id uuid primary key default gen_random_uuid(),
  subject text not null default '' check (char_length(subject) <= 150),
  preheader text not null default '' check (char_length(preheader) <= 200),
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 20000),
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'failed')),
  recipients int,
  failed int,
  test_sent_at timestamptz,
  test_sent_to text,
  sent_at timestamptz,
  sent_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.enc_newsletters enable row level security;

-- Admins, support admins and content admins run the newsletter.
create or replace function public.enc_newsletter_staff()
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.enc_staff s where s.user_id = (select auth.uid()) and s.role in ('admin', 'support', 'content'));
$$;
revoke all on function public.enc_newsletter_staff() from public, anon;
grant execute on function public.enc_newsletter_staff() to authenticated;

drop policy if exists "newsletter staff read" on public.enc_newsletters;
create policy "newsletter staff read" on public.enc_newsletters for select to authenticated using ((select public.enc_newsletter_staff()));
drop policy if exists "newsletter staff write drafts" on public.enc_newsletters;
create policy "newsletter staff write drafts" on public.enc_newsletters for insert to authenticated with check ((select public.enc_newsletter_staff()) and status = 'draft');
drop policy if exists "newsletter staff edit drafts" on public.enc_newsletters;
create policy "newsletter staff edit drafts" on public.enc_newsletters for update to authenticated
  using ((select public.enc_newsletter_staff()) and status = 'draft') with check ((select public.enc_newsletter_staff()) and status = 'draft');
drop policy if exists "newsletter staff delete drafts" on public.enc_newsletters;
create policy "newsletter staff delete drafts" on public.enc_newsletters for delete to authenticated using ((select public.enc_newsletter_staff()) and status = 'draft');

-- Editing a draft clears its test, so the issue that goes out is always the one that was tested.
create or replace function public.enc_newsletters_touch()
returns trigger language plpgsql set search_path to '' as $$
begin
  new.updated_at := now();
  if new.status = 'draft' and (new.subject, new.preheader, new.title, new.body) is distinct from (old.subject, old.preheader, old.title, old.body) then
    new.test_sent_at := null; new.test_sent_to := null;
  end if;
  return new;
end $$;
drop trigger if exists enc_newsletters_touch on public.enc_newsletters;
create trigger enc_newsletters_touch before update on public.enc_newsletters for each row execute function public.enc_newsletters_touch();

-- Send a test to yourself (p_test) or the issue to every subscriber.
create or replace function public.enc_newsletter_send(p_id uuid, p_test boolean)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare n public.enc_newsletters; me text; secret text; cnt int;
begin
  if not public.enc_newsletter_staff() then raise exception 'Only admins, support admins and content admins can send the newsletter.'; end if;
  select * into n from public.enc_newsletters where id = p_id for update;
  if n.id is null then raise exception 'This newsletter no longer exists.'; end if;
  if n.status <> 'draft' then raise exception 'This newsletter has already been sent.'; end if;
  if trim(n.subject) = '' or trim(n.body) = '' then raise exception 'Add a subject and a message first.'; end if;
  select email into me from auth.users where id = (select auth.uid());
  select count(*) into cnt from public.enc_newsletter_subscribers where unsubscribed_at is null;
  if not p_test then
    if n.test_sent_at is null then raise exception 'Send yourself a test first.'; end if;
    if cnt = 0 then raise exception 'There are no subscribers yet.'; end if;
    update public.enc_newsletters set status = 'sending', sent_by = (select auth.uid()), recipients = cnt where id = n.id;
  end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
    body := jsonb_build_object('type', 'newsletter_send', 'record', jsonb_build_object('id', n.id), 'context', jsonb_build_object('test', p_test, 'to', me)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  return jsonb_build_object('to', case when p_test then me end, 'recipients', case when p_test then 1 else cnt end);
end $$;
revoke all on function public.enc_newsletter_send(uuid, boolean) from public, anon;
grant execute on function public.enc_newsletter_send(uuid, boolean) to authenticated;

-- One-click unsubscribe from the link in every issue (no sign-in).
create or replace function public.enc_newsletter_unsubscribe(p_token uuid)
returns text language plpgsql security definer set search_path to '' as $$
declare em text;
begin
  update public.enc_newsletter_subscribers set unsubscribed_at = coalesce(unsubscribed_at, now()) where unsub_token = p_token returning email into em;
  return em;
end $$;
revoke all on function public.enc_newsletter_unsubscribe(uuid) from public;
grant execute on function public.enc_newsletter_unsubscribe(uuid) to anon, authenticated;
