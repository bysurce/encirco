-- Signed-out visitors can no longer call functions that only work for signed-in users or admins.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('enc_access_list','enc_apply_partner','enc_decide_partner_app','enc_invoice_mark_sent','enc_invoice_pay','enc_invoice_schedule','enc_invoice_send','enc_is_primary_admin','enc_kyb_check','enc_kyb_review','enc_kyb_submit','enc_set_access')
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end $$;
alter function public.enc_posts_touch() set search_path = public, pg_temp;
