-- Invoicing in the V1 app: a link the customer can open, sending by email from Encirco, payments and receipts,
-- and reminders before and after the due date. Invoices, customers and settings stay the owner's own rows (RLS).

alter table public.enc_invoices
  add column if not exists public_token text,
  add column if not exists reminders boolean not null default true,
  add column if not exists events jsonb not null default '[]'::jsonb,
  add column if not exists viewed_at timestamptz,
  add column if not exists last_reminder_at timestamptz;
update public.enc_invoices set public_token = encode(extensions.gen_random_bytes(16), 'hex') where public_token is null;
alter table public.enc_invoices alter column public_token set default encode(extensions.gen_random_bytes(16), 'hex');
alter table public.enc_invoices alter column public_token set not null;
create unique index if not exists enc_invoices_public_token on public.enc_invoices (public_token);
create index if not exists enc_invoices_owner_status on public.enc_invoices (owner_id, status, due_date);

-- Totals the same way the app shows them: subtotal, VAT on it, total, WHT on the subtotal, balance due.
create or replace function public.enc_invoice_totals(i public.enc_invoices) returns jsonb
language sql immutable set search_path = '' as $$
  with s as (select coalesce(sum(coalesce((x->>'qty')::numeric, 0) * coalesce((x->>'price')::numeric, 0)), 0) sub from jsonb_array_elements(coalesce(i.items, '[]'::jsonb)) x)
  select jsonb_build_object('sub', round(sub, 2), 'vat', round(sub * coalesce(i.vat_rate, 0) / 100, 2),
    'total', round(sub + sub * coalesce(i.vat_rate, 0) / 100, 2), 'wht', round(sub * coalesce(i.wht_rate, 0) / 100, 2),
    'due', round(sub + sub * coalesce(i.vat_rate, 0) / 100 - sub * coalesce(i.wht_rate, 0) / 100, 2),
    'paid', coalesce(i.paid_amount, 0),
    'balance', greatest(0, round(sub + sub * coalesce(i.vat_rate, 0) / 100 - sub * coalesce(i.wht_rate, 0) / 100 - coalesce(i.paid_amount, 0), 2)))
  from s $$;

-- Everything the invoice document needs: the invoice, the customer, the seller's business and invoice settings.
create or replace function public.enc_invoice_doc(i public.enc_invoices) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'invoice', to_jsonb(i) - 'owner_id' - 'events' || jsonb_build_object('totals', public.enc_invoice_totals(i)),
    'customer', (select jsonb_build_object('name', c.name, 'rc', c.rc, 'tin', c.tin, 'attn', c.attn, 'email', c.email, 'phone', c.phone, 'address', c.address) from public.enc_customers c where c.id = i.customer_id),
    'business', (select jsonb_build_object('name', b.name, 'kind', b.kind, 'rc', b.rc_number, 'address', b.address, 'tin', b.tin) from public.enc_businesses b where b.id = i.business_id),
    'seller', (select jsonb_build_object('tin', s.tin, 'vat_no', s.vat_no, 'vat_registered', s.vat_registered, 'email', s.email, 'phone', s.phone, 'bank', s.bank, 'account_no', s.account_no, 'account_name', s.account_name, 'terms', s.terms) from public.enc_invoice_settings s where s.owner_id = i.owner_id),
    'owner', (select jsonb_build_object('name', p.full_name, 'workspace', p.workspace_name) from public.enc_profiles p where p.id = i.owner_id)) $$;
revoke all on function public.enc_invoice_doc(public.enc_invoices) from public, anon, authenticated;

-- The customer's link (encir.co/i/?t=…). Drafts are never shown; the first open of a sent invoice is noted.
create or replace function public.enc_invoice_public(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices;
begin
  if coalesce(length(p_token), 0) < 24 then return null; end if;
  select * into i from public.enc_invoices where public_token = p_token;
  if i.id is null or i.status = 'draft' then return null; end if;
  if i.viewed_at is null and i.status = 'sent' then
    update public.enc_invoices set viewed_at = now(), events = events || jsonb_build_array(jsonb_build_object('kind', 'viewed', 'at', now())) where id = i.id;
  end if;
  return public.enc_invoice_doc(i);
end $$;
grant execute on function public.enc_invoice_public(text) to anon, authenticated;

-- Send the invoice, a reminder or a receipt to the customer by email from Encirco (reply-to the owner).
create or replace function public.enc_invoice_send(p_id uuid, p_kind text default 'send', p_message text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; c public.enc_customers; n int;
begin
  select * into i from public.enc_invoices where id = p_id and owner_id = (select auth.uid());
  if i.id is null then raise exception 'Invoice not found'; end if;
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
grant execute on function public.enc_invoice_send(uuid, text, text) to authenticated;

-- Record a payment (part or full). Fully paid invoices move to paid; a receipt can go out straight away.
create or replace function public.enc_invoice_pay(p_id uuid, p_amount numeric, p_date date default current_date, p_ref text default null, p_receipt boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; t jsonb;
begin
  select * into i from public.enc_invoices where id = p_id and owner_id = (select auth.uid());
  if i.id is null then raise exception 'Invoice not found'; end if;
  if i.status in ('draft', 'void') then raise exception 'Send the invoice before recording a payment.'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Enter the amount received.'; end if;
  update public.enc_invoices set paid_amount = coalesce(paid_amount, 0) + p_amount, paid_at = coalesce(p_date, current_date), paid_ref = coalesce(nullif(trim(p_ref), ''), paid_ref),
    events = events || jsonb_build_array(jsonb_build_object('kind', 'payment', 'at', now(), 'amount', p_amount, 'date', p_date, 'ref', nullif(trim(p_ref), '')))
  where id = i.id returning * into i;
  t := public.enc_invoice_totals(i);
  if (t->>'balance')::numeric <= 0 then update public.enc_invoices set status = 'paid' where id = i.id returning * into i; end if;
  if p_receipt then
    begin perform public.enc_invoice_send(i.id, 'receipt');
    exception when others then return jsonb_build_object('ok', true, 'status', i.status, 'totals', public.enc_invoice_totals(i), 'receipt_error', sqlerrm); end;
  end if;
  return jsonb_build_object('ok', true, 'status', i.status, 'totals', public.enc_invoice_totals(i), 'receipt', p_receipt);
end $$;
grant execute on function public.enc_invoice_pay(uuid, numeric, date, text, boolean) to authenticated;

-- Daily reminders: 3 days before the due date, on the due date and 7 days late, for sent, unpaid invoices.
create or replace function public.enc_invoice_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare i public.enc_invoices; c public.enc_customers; n int := 0; d date := (now() at time zone 'Africa/Lagos')::date;
begin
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
select cron.schedule('enc-invoice-reminders', '7 7 * * *', 'select public.enc_invoice_reminders()');
