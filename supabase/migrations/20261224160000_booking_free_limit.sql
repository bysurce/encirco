-- Encirco · Bookings on the Free plan: up to 3 booking links (event types).
-- One booking page, so one address (<slug>.encir.co), per account is already enforced by
-- enc_booking_pages.owner_id being the primary key; the address can be changed any time.
--
-- enc_on_free(uid): the same rule as plan() in v1-app.js. Free when there is no plan, the plan
-- is Starter, or a trial has ended.
-- enc_event_types_limit: refuses a 4th event type for a Free account. Links made before a
-- downgrade stay; only new ones are refused.

create or replace function public.enc_on_free(p_uid uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select coalesce((select p.plan is null or p.plan = 'starter'
      or (p.trial_ends_at is not null and p.trial_ends_at <= now() and p.trial_used)
    from public.enc_profiles p where p.id = p_uid), true)
$$;
revoke all on function public.enc_on_free(uuid) from public, anon;
grant execute on function public.enc_on_free(uuid) to service_role;

create or replace function public.enc_event_types_limit() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('enc_event_types:' || new.owner_id::text));
  if public.enc_on_free(new.owner_id)
     and (select count(*) from public.enc_event_types e where e.owner_id = new.owner_id) >= 3 then
    raise exception 'The Free plan includes 3 booking links. Upgrade to add more.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists enc_event_types_limit on public.enc_event_types;
create trigger enc_event_types_limit before insert on public.enc_event_types
  for each row execute function public.enc_event_types_limit();
