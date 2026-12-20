-- Customers signed in through "Sign in with Encirco" (OAuth): set up their card payment after an API/MCP submit,
-- and list the apps they've connected (Settings → Connected apps).
CREATE OR REPLACE FUNCTION public.enc_api_request_payment_c(p_owner uuid, p_filing uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.enc_filings where id = p_filing and owner_id = p_owner and partner_id is null) then raise exception 'not_found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', p_owner, 'role', 'authenticated')::text, true);
  return public.enc_request_payment(p_filing, 'card');
end $function$;

CREATE OR REPLACE FUNCTION public.enc_oauth_my_apps()
 RETURNS TABLE(client_id text, name text, connected_at timestamp with time zone, last_used_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select t.client_id, c.name, min(t.created_at), max(t.last_used_at)
  from public.enc_oauth_tokens t join public.enc_oauth_clients c on c.client_id = t.client_id
  where t.user_id = (select auth.uid()) and t.revoked_at is null and t.expires_at > now()
  group by t.client_id, c.name order by min(t.created_at) desc
$function$;

revoke all on function public.enc_api_request_payment_c(uuid, uuid) from public, anon, authenticated;
grant execute on function public.enc_api_request_payment_c(uuid, uuid) to service_role;
revoke all on function public.enc_oauth_my_apps() from public, anon;
grant execute on function public.enc_oauth_my_apps() to authenticated, service_role;
