-- The Vault, Invoices and Business email are for verified businesses: registered through Encirco, or brought in
-- and approved by Queen (KYB). Sending invoices is checked here too, not just in the app.
create or replace function public.enc_biz_verified(p_owner uuid, p_biz uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.enc_businesses b
    where b.owner_id = p_owner and (p_biz is null or b.id = p_biz)
      and (b.status = 'registered' or b.kyb_status = 'approved'
           or exists (select 1 from public.enc_filings f where f.business_id = b.id and f.filing_slug in ('company', 'business-name') and f.status = 'approved'))) $$;
revoke all on function public.enc_biz_verified(uuid, uuid) from public, anon;
grant execute on function public.enc_biz_verified(uuid, uuid) to authenticated;

create or replace function public.enc_invoice_send(p_id uuid, p_kind text default 'send', p_message text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; c public.enc_customers; n int;
begin
  select * into i from public.enc_invoices where id = p_id and owner_id = (select auth.uid());
  if i.id is null then raise exception 'Invoice not found'; end if;
  if not public.enc_biz_verified(i.owner_id, i.business_id) then raise exception 'Invoices are for registered businesses. Register your business or get it verified first.'; end if;
  if p_kind not in ('send', 'reminder', 'receipt') then raise exception 'Unknown email'; end if;
  if i.status = 'void' then raise exception 'This invoice is cancelled.'; end if;
  if p_kind = 'reminder' and i.status <> 'sent' then raise exception 'Only unpaid, sent invoices get reminders.'; end if;
  if p_kind = 'receipt' and coalesce(i.paid_amount, 0) <= 0 then raise exception 'Record a payment first.'; end if;
  if coalesce(jsonb_array_length(i.items), 0) = 0 then raise exception 'Add at least one item.'; end if;
  select * into c from public.enc_customers where id = i.customer_id;
  if c.email is null or c.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Add an email address for this customer first.'; end if;
  -- Keep it to normal use: at most 40 invoice emails an hour per account.
  select count(*) into n from public.enc_invoices x, jsonb_array_elements(x.events) e
   where x.owner_id = i.owner_id and e->>'kind' in ('sent', 'reminder', 'receipt') and (e->>'at')::timestamptz > now() - interval '1 hour';
  if n >= 40 then raise exception 'You’ve sent a lot of invoice emails in the last hour. Try again a little later.'; end if;
  update public.enc_invoices set
    status = case when p_kind = 'send' and status = 'draft' then 'sent' else status end,
    sent_at = case when p_kind = 'send' then coalesce(sent_at, now()) else sent_at end,
    last_reminder_at = case when p_kind = 'reminder' then now() else last_reminder_at end,
    events = events || jsonb_build_array(jsonb_build_object('kind', case p_kind when 'send' then 'sent' else p_kind end, 'at', now(), 'to', c.email))
  where id = i.id returning * into i;
  perform public.enc_mail_post(jsonb_build_object('type', 'invoice', 'kind', p_kind, 'doc', public.enc_invoice_doc(i), 'to', c.email, 'message', left(p_message, 1000)));
  return jsonb_build_object('ok', true, 'to', c.email, 'status', i.status);
end $$;
