-- Encirco · partner logins and team roles.
-- Applied to the live database on 2026-12-16 with the owner's approval.
--
-- What it does:
--  1. Partner people: adds email to enc_partner_members, lets partner members see their teammates.
--  2. Only admins add, change or remove partners, partner people, commissions and automations
--     (other staff keep read access). Before, any staff member could delete them.
--  3. A paused partner can still sign in and read, but can't change anything (handoffs, notes,
--     API keys, webhooks).
--  4. Admin-only functions to change a teammate's role or remove them, which refuse to remove or
--     demote the last admin.
--  5. enc_user_id_by_email(): lets the enc-admin-users server function find an account by email.
--     Only the server (service role) can call it.
--  6. The customer welcome email is skipped for people invited as partners or staff.
--  7. enc_partner_ids() can no longer be called by signed-out visitors.
-- Deletes no data.

-- ---------- 1. Partner people ----------
alter table public.enc_partner_members add column if not exists email text;

create policy "member read teammates" on public.enc_partner_members for select to authenticated
  using (partner_id in (select public.enc_partner_ids()));

-- ---------- 2. Only admins change partner records ----------
drop policy if exists "staff all partners" on public.enc_partners;
create policy "staff read partners" on public.enc_partners for select to authenticated using (public.enc_is_staff());
create policy "admin write partners" on public.enc_partners for all to authenticated using (public.enc_is_admin()) with check (public.enc_is_admin());

drop policy if exists "staff all members" on public.enc_partner_members;
create policy "staff read members" on public.enc_partner_members for select to authenticated using (public.enc_is_staff());
create policy "admin write members" on public.enc_partner_members for all to authenticated using (public.enc_is_admin()) with check (public.enc_is_admin());

drop policy if exists "staff all commissions" on public.enc_partner_commissions;
create policy "staff read commissions" on public.enc_partner_commissions for select to authenticated using (public.enc_is_staff());
create policy "admin write commissions" on public.enc_partner_commissions for all to authenticated using (public.enc_is_admin()) with check (public.enc_is_admin());

drop policy if exists "staff all automations" on public.enc_automations;
create policy "staff read automations" on public.enc_automations for select to authenticated using (public.enc_is_staff());
create policy "admin write automations" on public.enc_automations for all to authenticated using (public.enc_is_admin()) with check (public.enc_is_admin());

-- ---------- 3. Paused partners read only ----------
create or replace function public.enc_partner_ids_active() returns setof uuid
  language sql stable security definer set search_path = '' as
$$ select m.partner_id from public.enc_partner_members m join public.enc_partners p on p.id = m.partner_id
   where m.user_id = (select auth.uid()) and p.status <> 'paused' $$;

revoke execute on function public.enc_partner_ids() from public, anon;
revoke execute on function public.enc_partner_ids_active() from public, anon;
grant execute on function public.enc_partner_ids() to authenticated;
grant execute on function public.enc_partner_ids_active() to authenticated;

alter policy "partner update handoffs" on public.enc_handoffs
  using (partner_id in (select public.enc_partner_ids_active())) with check (partner_id in (select public.enc_partner_ids_active()));
alter policy "partner add handoff events" on public.enc_handoff_events
  with check (actor_kind = 'partner' and handoff_id in (select id from public.enc_handoffs where partner_id in (select public.enc_partner_ids_active())));

drop policy if exists "partner own keys" on public.enc_api_keys;
create policy "partner read keys" on public.enc_api_keys for select to authenticated using (partner_id in (select public.enc_partner_ids()));
create policy "partner add keys" on public.enc_api_keys for insert to authenticated with check (partner_id in (select public.enc_partner_ids_active()));
create policy "partner change keys" on public.enc_api_keys for update to authenticated using (partner_id in (select public.enc_partner_ids_active())) with check (partner_id in (select public.enc_partner_ids_active()));

drop policy if exists "partner own webhooks" on public.enc_webhooks;
create policy "partner read webhooks" on public.enc_webhooks for select to authenticated using (partner_id in (select public.enc_partner_ids()));
create policy "partner add webhooks" on public.enc_webhooks for insert to authenticated with check (partner_id in (select public.enc_partner_ids_active()));
create policy "partner change webhooks" on public.enc_webhooks for update to authenticated using (partner_id in (select public.enc_partner_ids_active())) with check (partner_id in (select public.enc_partner_ids_active()));
create policy "partner delete webhooks" on public.enc_webhooks for delete to authenticated using (partner_id in (select public.enc_partner_ids_active()));

-- ---------- 4. Team roles ----------
create or replace function public.enc_admin_set_staff_role(p_user uuid, p_role text) returns void
  language plpgsql security definer set search_path = '' as
$$
declare who text; was text;
begin
  if not public.enc_is_admin() then raise exception 'Only admins can change roles'; end if;
  if p_role not in ('admin', 'agent', 'finance', 'support') then raise exception 'Pick a role'; end if;
  select role, name into was, who from public.enc_staff where user_id = p_user;
  if not found then raise exception 'That person isn’t on the team'; end if;
  if was = 'admin' and p_role <> 'admin' and (select count(*) from public.enc_staff where role = 'admin') <= 1 then
    raise exception 'Encirco needs at least one admin. Make someone else an admin first.';
  end if;
  update public.enc_staff set role = p_role where user_id = p_user;
  insert into public.enc_audit (actor, actor_kind, actor_name, action)
  select auth.uid(), 'staff', s.name, 'Changed ' || coalesce(who, 'a teammate') || '’s role from ' || was || ' to ' || p_role
  from public.enc_staff s where s.user_id = auth.uid();
end $$;

create or replace function public.enc_admin_remove_staff(p_user uuid) returns void
  language plpgsql security definer set search_path = '' as
$$
declare who text; was text;
begin
  if not public.enc_is_admin() then raise exception 'Only admins can remove teammates'; end if;
  select role, name into was, who from public.enc_staff where user_id = p_user;
  if not found then raise exception 'That person isn’t on the team'; end if;
  if was = 'admin' and (select count(*) from public.enc_staff where role = 'admin') <= 1 then
    raise exception 'Encirco needs at least one admin. Make someone else an admin first.';
  end if;
  insert into public.enc_audit (actor, actor_kind, actor_name, action)
  select auth.uid(), 'staff', s.name, 'Removed ' || coalesce(who, 'a teammate') || ' (' || was || ') from the team'
  from public.enc_staff s where s.user_id = auth.uid();
  delete from public.enc_staff where user_id = p_user;
end $$;

revoke execute on function public.enc_admin_set_staff_role(uuid, text) from public, anon;
revoke execute on function public.enc_admin_remove_staff(uuid) from public, anon;
grant execute on function public.enc_admin_set_staff_role(uuid, text) to authenticated;
grant execute on function public.enc_admin_remove_staff(uuid) to authenticated;

-- Staff can see teammates' sign-in emails on the Team screen (staff only).
create or replace function public.enc_staff_emails() returns table (user_id uuid, email text, last_sign_in_at timestamptz)
  language sql stable security definer set search_path = '' as
$$ select u.id, u.email::text, u.last_sign_in_at from auth.users u
   where public.enc_is_staff() and (u.id in (select s.user_id from public.enc_staff s) or u.id in (select m.user_id from public.enc_partner_members m)) $$;
revoke execute on function public.enc_staff_emails() from public, anon;
grant execute on function public.enc_staff_emails() to authenticated;

-- ---------- 5. Server lookup by email ----------
create or replace function public.enc_user_id_by_email(p_email text) returns uuid
  language sql stable security definer set search_path = '' as
$$ select id from auth.users where lower(email) = lower(trim(p_email)) limit 1 $$;
revoke execute on function public.enc_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.enc_user_id_by_email(text) to service_role;

-- ---------- 6. No customer welcome for invited partners and staff ----------
create or replace function public.enc_notify_welcome()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  secret text;
begin
  if old.email_confirmed_at is not null or new.email_confirmed_at is null then
    return new;
  end if;
  if coalesce(new.raw_user_meta_data ->> 'invited_as', '') <> '' then
    return new;
  end if;

  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(
      url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
      body := jsonb_build_object(
        'type', 'account_welcome',
        'record', jsonb_build_object(
          'id', new.id,
          'email', new.email,
          'full_name', nullif(left(new.raw_user_meta_data ->> 'full_name', 120), '')
        )
      ),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret),
      timeout_milliseconds := 10000
    );
  exception when others then
    raise warning 'encirco welcome email failed: %', sqlerrm;
  end;
  return new;
end $$;

revoke execute on function public.enc_notify_welcome() from public, anon, authenticated;
