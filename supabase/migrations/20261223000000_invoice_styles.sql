-- Invoices rebuilt to Figma "V1 · 10 Invoices": styles (Studio, Statement, Display, Ledger), send with a custom
-- subject, message and Cc, scheduled sending, payment method on recorded payments, and the customer's
-- "I've sent the money" on the pay page, which tells the seller. Encirco never holds the money.

alter table public.enc_invoices
  add column if not exists style jsonb not null default '{}'::jsonb,
  add column if not exists send_on date,
  add column if not exists send_opts jsonb not null default '{}'::jsonb,
  add column if not exists claimed_at timestamptz;

alter table public.enc_invoice_settings
  add column if not exists styles jsonb not null default '[]'::jsonb,
  add column if not exists default_style text;

-- The document now carries the invoice's style (it is part of the invoice row) and the seller's account email,
-- which the pay page doesn't show but the "I've paid" email needs.
create or replace function public.enc_invoice_doc(i public.enc_invoices) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'invoice', to_jsonb(i) - 'owner_id' - 'events' - 'send_opts' || jsonb_build_object('totals', public.enc_invoice_totals(i)),
    'customer', (select jsonb_build_object('name', c.name, 'rc', c.rc, 'tin', c.tin, 'attn', c.attn, 'email', c.email, 'phone', c.phone, 'address', c.address) from public.enc_customers c where c.id = i.customer_id),
    'business', (select jsonb_build_object('name', b.name, 'kind', b.kind, 'rc', b.rc_number, 'address', b.address, 'tin', b.tin) from public.enc_businesses b where b.id = i.business_id),
    'seller', (select jsonb_build_object('tin', s.tin, 'vat_no', s.vat_no, 'vat_registered', s.vat_registered, 'email', s.email, 'phone', s.phone, 'bank', s.bank, 'account_no', s.account_no, 'account_name', s.account_name, 'terms', s.terms) from public.enc_invoice_settings s where s.owner_id = i.owner_id),
    'owner', (select jsonb_build_object('name', p.full_name, 'workspace', p.workspace_name) from public.enc_profiles p where p.id = i.owner_id)) $$;
revoke all on function public.enc_invoice_doc(public.enc_invoices) from public, anon, authenticated;

-- Sending without the signed-in check, used by enc_invoice_send and by the daily schedule.
create or replace function public.enc_invoice_send_core(p_id uuid, p_kind text, p_message text default null, p_subject text default null, p_cc text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; c public.enc_customers; n int; cc text := nullif(lower(trim(p_cc)), '');
begin
  select * into i from public.enc_invoices where id = p_id;
  if i.id is null then raise exception 'Invoice not found'; end if;
  if not public.enc_biz_verified(i.owner_id, i.business_id) then raise exception 'Invoices are for registered businesses. Register your business or get it verified first.'; end if;
  if p_kind not in ('send', 'reminder', 'receipt') then raise exception 'Unknown email'; end if;
  if i.status = 'void' then raise exception 'This invoice is cancelled.'; end if;
  if p_kind = 'reminder' and i.status <> 'sent' then raise exception 'Only unpaid, sent invoices get reminders.'; end if;
  if p_kind = 'receipt' and coalesce(i.paid_amount, 0) <= 0 then raise exception 'Record a payment first.'; end if;
  if coalesce(jsonb_array_length(i.items), 0) = 0 then raise exception 'Add at least one item.'; end if;
  if cc is not null and cc !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'The Cc address doesn’t look right.'; end if;
  select * into c from public.enc_customers where id = i.customer_id;
  if c.email is null or c.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Add an email address for this customer first.'; end if;
  select count(*) into n from public.enc_invoices x, jsonb_array_elements(x.events) e
   where x.owner_id = i.owner_id and e->>'kind' in ('sent', 'reminder', 'receipt') and (e->>'at')::timestamptz > now() - interval '1 hour';
  if n >= 40 then raise exception 'You’ve sent a lot of invoice emails in the last hour. Try again a little later.'; end if;
  update public.enc_invoices set
    status = case when p_kind = 'send' and status = 'draft' then 'sent' else status end,
    sent_at = case when p_kind = 'send' then coalesce(sent_at, now()) else sent_at end,
    send_on = case when p_kind = 'send' then null else send_on end,
    last_reminder_at = case when p_kind = 'reminder' then now() else last_reminder_at end,
    events = events || jsonb_build_array(jsonb_build_object('kind', case p_kind when 'send' then 'sent' else p_kind end, 'at', now(), 'to', c.email) || case when cc is null then '{}'::jsonb else jsonb_build_object('cc', cc) end)
  where id = i.id returning * into i;
  perform public.enc_mail_post(jsonb_build_object('type', 'invoice', 'kind', p_kind, 'doc', public.enc_invoice_doc(i), 'to', c.email, 'cc', cc,
    'message', left(nullif(trim(p_message), ''), 2000), 'subject', left(nullif(trim(p_subject), ''), 160)));
  return jsonb_build_object('ok', true, 'to', c.email, 'status', i.status);
end $$;
revoke all on function public.enc_invoice_send_core(uuid, text, text, text, text) from public, anon, authenticated;

drop function if exists public.enc_invoice_send(uuid, text, text);
create or replace function public.enc_invoice_send(p_id uuid, p_kind text default 'send', p_message text default null, p_subject text default null, p_cc text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.enc_invoices where id = p_id and owner_id = (select auth.uid())) then raise exception 'Invoice not found'; end if;
  return public.enc_invoice_send_core(p_id, p_kind, p_message, p_subject, p_cc);
end $$;
grant execute on function public.enc_invoice_send(uuid, text, text, text, text) to authenticated;

-- Send later: the draft goes out on the morning of that day (Lagos time), with the subject, note and Cc saved now.
create or replace function public.enc_invoice_schedule(p_id uuid, p_on date, p_message text default null, p_subject text default null, p_cc text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; c public.enc_customers; d date := (now() at time zone 'Africa/Lagos')::date;
begin
  select * into i from public.enc_invoices where id = p_id and owner_id = (select auth.uid());
  if i.id is null then raise exception 'Invoice not found'; end if;
  if i.status <> 'draft' then raise exception 'Only drafts can be scheduled.'; end if;
  if p_on is null then
    update public.enc_invoices set send_on = null, send_opts = '{}' where id = i.id;
    return jsonb_build_object('ok', true, 'send_on', null);
  end if;
  if p_on <= d then raise exception 'Pick a day after today, or send it now.'; end if;
  if p_on > d + 180 then raise exception 'Pick a day in the next six months.'; end if;
  if not public.enc_biz_verified(i.owner_id, i.business_id) then raise exception 'Invoices are for registered businesses. Register your business or get it verified first.'; end if;
  select * into c from public.enc_customers where id = i.customer_id;
  if c.email is null then raise exception 'Add an email address for this customer first.'; end if;
  if nullif(trim(p_cc), '') is not null and trim(p_cc) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'The Cc address doesn’t look right.'; end if;
  update public.enc_invoices set send_on = p_on,
    send_opts = jsonb_strip_nulls(jsonb_build_object('message', left(nullif(trim(p_message), ''), 2000), 'subject', left(nullif(trim(p_subject), ''), 160), 'cc', nullif(lower(trim(p_cc)), '')))
  where id = i.id;
  return jsonb_build_object('ok', true, 'send_on', p_on);
end $$;
grant execute on function public.enc_invoice_schedule(uuid, date, text, text, text) to authenticated;

-- Record a payment, now with how it was paid.
drop function if exists public.enc_invoice_pay(uuid, numeric, date, text, boolean);
create or replace function public.enc_invoice_pay(p_id uuid, p_amount numeric, p_date date default current_date, p_ref text default null, p_receipt boolean default false, p_method text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; t jsonb; m text := nullif(trim(p_method), '');
begin
  select * into i from public.enc_invoices where id = p_id and owner_id = (select auth.uid());
  if i.id is null then raise exception 'Invoice not found'; end if;
  if i.status in ('draft', 'void') then raise exception 'Send the invoice before recording a payment.'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Enter the amount received.'; end if;
  if m is not null and m not in ('Bank transfer', 'Cash', 'POS', 'Cheque', 'Other') then m := 'Other'; end if;
  update public.enc_invoices set paid_amount = coalesce(paid_amount, 0) + p_amount, paid_at = coalesce(p_date, current_date), paid_ref = coalesce(nullif(trim(p_ref), ''), paid_ref),
    events = events || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('kind', 'payment', 'at', now(), 'amount', p_amount, 'date', p_date, 'ref', nullif(trim(p_ref), ''), 'method', m)))
  where id = i.id returning * into i;
  t := public.enc_invoice_totals(i);
  if (t->>'balance')::numeric <= 0 then update public.enc_invoices set status = 'paid' where id = i.id returning * into i; end if;
  if p_receipt then
    begin perform public.enc_invoice_send_core(i.id, 'receipt');
    exception when others then return jsonb_build_object('ok', true, 'status', i.status, 'totals', public.enc_invoice_totals(i), 'receipt_error', sqlerrm); end;
  end if;
  return jsonb_build_object('ok', true, 'status', i.status, 'totals', public.enc_invoice_totals(i), 'receipt', p_receipt);
end $$;
grant execute on function public.enc_invoice_pay(uuid, numeric, date, text, boolean, text) to authenticated;

-- The customer taps "I've sent the money" on the pay page. Nothing changes on the invoice's balance; the seller
-- is told to check their bank and record the payment. At most once every 10 minutes per invoice.
create or replace function public.enc_invoice_claim(p_token text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; owner_email text;
begin
  if coalesce(length(p_token), 0) < 24 then raise exception 'Invoice not found'; end if;
  select * into i from public.enc_invoices where public_token = p_token;
  if i.id is null or i.status <> 'sent' then raise exception 'This invoice isn’t open for payment.'; end if;
  if i.claimed_at is not null and i.claimed_at > now() - interval '10 minutes' then return jsonb_build_object('ok', true, 'again', true); end if;
  update public.enc_invoices set claimed_at = now(),
    events = events || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('kind', 'claimed', 'at', now(), 'note', left(nullif(trim(p_note), ''), 200))))
  where id = i.id returning * into i;
  select coalesce(s.email, u.email) into owner_email from auth.users u left join public.enc_invoice_settings s on s.owner_id = u.id where u.id = i.owner_id;
  if owner_email is not null then
    perform public.enc_mail_post(jsonb_build_object('type', 'invoice', 'kind', 'claimed', 'doc', public.enc_invoice_doc(i), 'to', owner_email, 'id', i.id, 'note', left(nullif(trim(p_note), ''), 200)));
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.enc_invoice_claim(text, text) to anon, authenticated;

-- The daily run now also sends drafts scheduled for today, before the reminders.
create or replace function public.enc_invoice_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; c public.enc_customers; n int := 0; d date := (now() at time zone 'Africa/Lagos')::date;
begin
  for i in select * from public.enc_invoices x where x.status = 'draft' and x.send_on is not null and x.send_on <= d loop
    begin
      perform public.enc_invoice_send_core(i.id, 'send', i.send_opts->>'message', i.send_opts->>'subject', i.send_opts->>'cc');
      n := n + 1;
    exception when others then
      update public.enc_invoices set send_on = null, events = events || jsonb_build_array(jsonb_build_object('kind', 'schedule_failed', 'at', now(), 'error', sqlerrm)) where id = i.id;
    end;
  end loop;
  for i in select * from public.enc_invoices x where x.status = 'sent' and x.reminders and x.due_date in (d + 3, d, d - 7)
    and (x.last_reminder_at is null or x.last_reminder_at < now() - interval '20 hours') loop
    select * into c from public.enc_customers where id = i.customer_id;
    continue when c.email is null;
    update public.enc_invoices set last_reminder_at = now(),
      events = events || jsonb_build_array(jsonb_build_object('kind', 'auto_reminder', 'at', now(), 'to', c.email, 'when', case when i.due_date > d then 'before' when i.due_date = d then 'due' else 'late' end))
    where id = i.id returning * into i;
    perform public.enc_mail_post(jsonb_build_object('type', 'invoice', 'kind', 'auto_reminder', 'doc', public.enc_invoice_doc(i), 'to', c.email, 'when', case when i.due_date > d then 'before' when i.due_date = d then 'due' else 'late' end));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.enc_invoice_reminders() from public, anon, authenticated;
