-- Staff and admin accounts are customers too: they can register businesses and file. List every account,
-- and say which ones are on the Encirco team so the console can mark them.
drop function if exists public.enc_admin_customers();
create function public.enc_admin_customers()
returns table(user_id uuid, email text, full_name text, phone text, plan text, workspace_name text, created_at timestamptz, staff_role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.enc_is_staff() then raise exception 'Staff only'; end if;
  return query select u.id, u.email::text, p.full_name, p.phone, p.plan, p.workspace_name, u.created_at, s.role::text
    from auth.users u join public.enc_profiles p on p.id = u.id
    left join public.enc_staff s on s.user_id = u.id
   order by u.created_at desc limit 2000;
end $$;
revoke all on function public.enc_admin_customers() from public, anon;
grant execute on function public.enc_admin_customers() to authenticated;
