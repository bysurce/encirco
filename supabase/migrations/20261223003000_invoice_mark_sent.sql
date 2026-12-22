-- "Share a link" in the Send invoice box: mark a draft as sent without emailing it, so its link opens.
create or replace function public.enc_invoice_mark_sent(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices;
begin
  select * into i from public.enc_invoices where id = p_id and owner_id = (select auth.uid());
  if i.id is null then raise exception 'Invoice not found'; end if;
  if not public.enc_biz_verified(i.owner_id, i.business_id) then raise exception 'Invoices are for registered businesses. Register your business or get it verified first.'; end if;
  if i.status <> 'draft' then return jsonb_build_object('ok', true, 'status', i.status, 'token', i.public_token); end if;
  if coalesce(jsonb_array_length(i.items), 0) = 0 then raise exception 'Add at least one item.'; end if;
  update public.enc_invoices set status = 'sent', sent_at = now(), send_on = null,
    events = events || jsonb_build_array(jsonb_build_object('kind', 'shared', 'at', now()))
  where id = i.id returning * into i;
  return jsonb_build_object('ok', true, 'status', i.status, 'token', i.public_token);
end $$;
grant execute on function public.enc_invoice_mark_sent(uuid) to authenticated;
