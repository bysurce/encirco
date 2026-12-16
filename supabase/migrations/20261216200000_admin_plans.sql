-- Encirco · admins assign plans to customers.
-- Applied to the live database on 2026-12-16 with the owner's approval.
--
-- What it does:
--  1. enc_admin_plans(): staff can list every customer with their plan and when it ends.
--  2. enc_admin_set_plan(user, plan, until): admins only. Sets a customer's plan, with an
--     optional end date (after it, the app treats them as Starter again). Written to the audit log.
--  3. A second lock on plan, trial_ends_at and trial_used in enc_profiles. Column grants already stop
--     customers writing them; this trigger keeps it that way if grants change. Only enc_start_trial
--     (the free trial) and enc_admin_set_plan can change them.
-- Trial run on 2026-12-16 inside a rolled-back transaction: customer self-upgrade refused, customer can
-- still edit their name and start a free trial, admin set Firms for 30 days and Enterprise with no end,
-- bad plan and past dates refused, non-staff can't list or set plans.

-- 1. List
create or replace function public.enc_admin_plans()
returns table(user_id uuid, email text, full_name text, workspace_name text, plan text, trial_ends_at timestamptz, trial_used boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.enc_is_staff() then raise exception 'Staff only'; end if;
  return query select u.id, u.email::text, p.full_name, p.workspace_name, p.plan, p.trial_ends_at, p.trial_used, u.created_at
    from auth.users u join public.enc_profiles p on p.id = u.id
   where not exists (select 1 from public.enc_staff s where s.user_id = u.id)
   order by u.created_at desc limit 2000;
end $$;
revoke all on function public.enc_admin_plans() from public, anon;
grant execute on function public.enc_admin_plans() to authenticated;

-- 2. Set
create or replace function public.enc_admin_set_plan(p_user uuid, p_plan text, p_until timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
declare who text; was text; pname text;
begin
  if not public.enc_is_admin() then raise exception 'Only admins can change plans'; end if;
  select name into pname from public.enc_plans where slug = p_plan;
  if pname is null then raise exception 'Pick a plan'; end if;
  if p_until is not null and p_until <= now() then raise exception 'Pick an end date in the future, or leave it empty'; end if;
  select p.plan, coalesce(p.workspace_name, p.full_name) into was, who from public.enc_profiles p where p.id = p_user;
  if not found then raise exception 'That customer wasn’t found'; end if;
  update public.enc_profiles
     set plan = p_plan,
         trial_ends_at = case when p_plan = 'starter' then null else p_until end
   where id = p_user;
  insert into public.enc_audit (actor, actor_kind, actor_name, action, ref)
  select auth.uid(), 'staff', s.name,
         'Set ' || coalesce(who, 'a customer') || '’s plan to ' || pname
         || case when p_until is not null and p_plan <> 'starter' then ' until ' || to_char(p_until at time zone 'Africa/Lagos', 'DD Mon YYYY') else '' end
         || coalesce(' (was ' || was || ')', ''),
         'Plans'
    from public.enc_staff s where s.user_id = auth.uid();
end $$;
revoke all on function public.enc_admin_set_plan(uuid, text, timestamptz) from public, anon;
grant execute on function public.enc_admin_set_plan(uuid, text, timestamptz) to authenticated;

-- 3. Lock the plan columns against direct writes from the app's users.
-- Security definer functions run as their owner, so enc_start_trial and enc_admin_set_plan pass.
create or replace function public.enc_profiles_guard_plan()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.plan is distinct from old.plan
          or new.trial_ends_at is distinct from old.trial_ends_at
          or new.trial_used is distinct from old.trial_used) then
    raise exception 'Only an Encirco admin can change a plan';
  end if;
  return new;
end $$;
drop trigger if exists enc_profiles_guard_plan on public.enc_profiles;
create trigger enc_profiles_guard_plan before update on public.enc_profiles
  for each row execute function public.enc_profiles_guard_plan();
