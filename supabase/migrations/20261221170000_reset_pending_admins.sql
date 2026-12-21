-- 21 Dec 2026: all test data was cleared (every account except the ChatGPT reviewer, all filings, businesses,
-- partners, documents and uploaded files). The two admins get admin back automatically when they sign up again,
-- once their email is confirmed. The list lives in Vault (enc_pending_admins), not in public settings.
create or replace function public.enc_grant_pending_admin()
returns trigger language plpgsql security definer set search_path to '' as $$
declare lst text; sid uuid; em text := lower(coalesce(new.email, ''));
begin
  if new.email_confirmed_at is null or em = '' then return new; end if;
  select id, decrypted_secret into sid, lst from vault.decrypted_secrets where name = 'enc_pending_admins';
  if lst is null or not (em = any (string_to_array(lower(replace(lst, ' ', '')), ','))) then return new; end if;
  insert into public.enc_staff (user_id, name, role, primary_admin)
    values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)), 'admin', em = 'getchidera@gmail.com')
    on conflict (user_id) do update set role = 'admin';
  perform vault.update_secret(sid, array_to_string(array_remove(string_to_array(lower(replace(lst, ' ', '')), ','), em), ','));
  return new;
end $$;
drop trigger if exists enc_grant_pending_admin on auth.users;
create trigger enc_grant_pending_admin after insert or update of email_confirmed_at on auth.users for each row execute function public.enc_grant_pending_admin();
