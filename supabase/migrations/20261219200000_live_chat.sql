-- Live chat: Compass answers first; when it can't, the customer hands over to a person (Queen, the Encirco team).
-- Staff see waiting chats in the admin Inbox and reply in real time.

create table if not exists public.enc_chats (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid references public.enc_businesses(id) on delete set null,
  status text not null default 'compass' check (status in ('compass', 'waiting', 'open', 'closed')),
  assignee uuid,
  handed_off_at timestamptz,
  last_sender text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enc_chats_owner on public.enc_chats (owner_id, updated_at desc);
create index if not exists enc_chats_status on public.enc_chats (status, updated_at desc);

create table if not exists public.enc_chat_messages (
  id bigint generated always as identity primary key,
  chat_id uuid not null references public.enc_chats(id) on delete cascade,
  sender text not null check (sender in ('customer', 'compass', 'agent', 'system')),
  author_name text,
  body text not null check (char_length(body) between 1 and 6000),
  created_at timestamptz not null default now()
);
create index if not exists enc_chat_messages_chat on public.enc_chat_messages (chat_id, created_at);

alter table public.enc_chats enable row level security;
alter table public.enc_chat_messages enable row level security;

create policy "own or staff read chats" on public.enc_chats for select to authenticated
  using (owner_id = (select auth.uid()) or public.enc_is_staff());
create policy "start own chat" on public.enc_chats for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'compass' and assignee is null);
create policy "staff update chats" on public.enc_chats for update to authenticated
  using (public.enc_is_staff()) with check (public.enc_is_staff());

create policy "own or staff read chat messages" on public.enc_chat_messages for select to authenticated
  using (exists (select 1 from public.enc_chats c where c.id = chat_id and (c.owner_id = (select auth.uid()) or public.enc_is_staff())));
-- Customers write their own messages, and Compass's answers while the chat is still with Compass.
create policy "customer writes own chat" on public.enc_chat_messages for insert to authenticated
  with check (exists (select 1 from public.enc_chats c where c.id = chat_id and c.owner_id = (select auth.uid()) and c.status <> 'closed'
    and (sender = 'customer' or (sender = 'compass' and c.status = 'compass'))));
create policy "staff write chat" on public.enc_chat_messages for insert to authenticated
  with check (public.enc_is_staff() and sender in ('agent', 'system'));

grant select, insert on public.enc_chats to authenticated;
grant update (status, assignee, updated_at) on public.enc_chats to authenticated;
grant select, insert on public.enc_chat_messages to authenticated;

-- Names on messages come from the server, not the browser. Agents always appear as Queen.
create or replace function public.enc_chat_message_before()
 returns trigger language plpgsql security definer set search_path to '' as $$
begin
  new.author_name := case new.sender
    when 'customer' then coalesce((select full_name from public.enc_profiles where id = (select auth.uid())), 'You')
    when 'compass' then 'Compass'
    when 'agent' then 'Queen'
    else 'Encirco' end;
  new.created_at := now();
  return new;
end $$;
create trigger enc_chat_message_before before insert on public.enc_chat_messages
  for each row execute function public.enc_chat_message_before();

create or replace function public.enc_chat_message_after()
 returns trigger language plpgsql security definer set search_path to '' as $$
begin
  update public.enc_chats set updated_at = now(), last_sender = new.sender,
    status = case when new.sender = 'agent' and status = 'waiting' then 'open' else status end,
    assignee = case when new.sender = 'agent' and assignee is null then (select auth.uid()) else assignee end
  where id = new.chat_id;
  return new;
end $$;
create trigger enc_chat_message_after after insert on public.enc_chat_messages
  for each row execute function public.enc_chat_message_after();

-- Hand the chat to a person.
create or replace function public.enc_chat_handoff(p_chat uuid)
 returns text language plpgsql security definer set search_path to '' as $$
declare c public.enc_chats;
begin
  select * into c from public.enc_chats where id = p_chat and owner_id = (select auth.uid()) for update;
  if c.id is null then raise exception 'Chat not found'; end if;
  if c.status in ('waiting', 'open') then return c.status; end if;
  update public.enc_chats set status = 'waiting', handed_off_at = now(), updated_at = now() where id = c.id;
  insert into public.enc_chat_messages (chat_id, sender, body)
  values (c.id, 'system', 'You’re through to the Encirco team. Queen will reply here, usually within 10 minutes between 8am and 8pm. You can close this and come back.');
  return 'waiting';
end $$;

-- Customer ends the chat.
create or replace function public.enc_chat_close(p_chat uuid)
 returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.enc_chats set status = 'closed', updated_at = now()
   where id = p_chat and (owner_id = (select auth.uid()) or public.enc_is_staff());
end $$;

revoke all on function public.enc_chat_handoff(uuid), public.enc_chat_close(uuid) from public, anon;
grant execute on function public.enc_chat_handoff(uuid), public.enc_chat_close(uuid) to authenticated;

alter publication supabase_realtime add table public.enc_chats, public.enc_chat_messages;
-- Follow-up (applied as live_chat_team_alert): enc_chat_handoff also emails the team (type chat_waiting via encirco-email).
