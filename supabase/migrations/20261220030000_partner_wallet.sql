-- Prepaid wallet for API / MCP partners.
-- Partners top up (Paystack, or a bank transfer that finance records); every live submission through the
-- API deducts its all-in price in the same transaction that submits it, and is refused if the balance is short.
-- Balance = sum of the ledger. Rows are only ever written by the functions below.

create table if not exists public.enc_wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.enc_partners(id) on delete cascade,
  livemode boolean not null default true,
  amount_ngn bigint not null check (amount_ngn <> 0),
  kind text not null check (kind in ('topup', 'charge', 'refund', 'adjustment')),
  filing_id uuid references public.enc_filings(id) on delete set null,
  reference text,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists enc_wallet_ledger_reference on public.enc_wallet_ledger (reference) where reference is not null;
create unique index if not exists enc_wallet_ledger_one_charge on public.enc_wallet_ledger (filing_id) where kind = 'charge';
create unique index if not exists enc_wallet_ledger_one_refund on public.enc_wallet_ledger (filing_id) where kind = 'refund';
create index if not exists enc_wallet_ledger_partner on public.enc_wallet_ledger (partner_id, livemode, created_at desc);

alter table public.enc_wallet_ledger enable row level security;
drop policy if exists enc_wallet_ledger_read on public.enc_wallet_ledger;
create policy enc_wallet_ledger_read on public.enc_wallet_ledger for select to authenticated
  using (partner_id in (select public.enc_partner_ids()) or (select public.enc_is_staff()));

-- Live balance (members see their own partner, staff see all; RLS applies).
create or replace function public.enc_wallet_balance(p_partner uuid)
returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(amount_ngn), 0)::bigint from public.enc_wallet_ledger where partner_id = p_partner and livemode
$$;
grant execute on function public.enc_wallet_balance(uuid) to authenticated, service_role;

-- API submit: charge the wallet and submit in one step. Locks the partner row so two submissions
-- can't both spend the same balance. Test mode never charges.
create or replace function public.enc_api_wallet_submit(p_partner uuid, p_filing uuid, p_updated_at timestamptz, p_amount bigint, p_live boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare bal bigint := 0; n int;
begin
  perform 1 from public.enc_partners where id = p_partner for update;
  if p_live then
    select coalesce(sum(amount_ngn), 0) into bal from public.enc_wallet_ledger where partner_id = p_partner and livemode;
    if bal < coalesce(p_amount, 0) then
      return jsonb_build_object('ok', false, 'reason', 'insufficient_funds', 'balance', bal, 'amount', p_amount);
    end if;
  end if;
  update public.enc_filings
     set status = 'submitted', submitted_at = now(), payment_method = 'partner', amount_ngn = p_amount, payment_status = 'paid', paid_at = now()
   where id = p_filing and partner_id = p_partner and status = 'draft' and updated_at = p_updated_at;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', false, 'reason', 'busy'); end if;
  if p_live and coalesce(p_amount, 0) > 0 then
    insert into public.enc_wallet_ledger (partner_id, livemode, amount_ngn, kind, filing_id, note)
    values (p_partner, true, -p_amount, 'charge', p_filing, 'Registration submitted');
    bal := bal - p_amount;
  end if;
  return jsonb_build_object('ok', true, 'balance', bal);
end $$;
revoke all on function public.enc_api_wallet_submit(uuid, uuid, timestamptz, bigint, boolean) from public, anon, authenticated;
grant execute on function public.enc_api_wallet_submit(uuid, uuid, timestamptz, bigint, boolean) to service_role;

-- Paystack top-up (called by the paystack function after Paystack confirms the charge). Safe to repeat.
create or replace function public.enc_wallet_topup(p_partner uuid, p_live boolean, p_amount bigint, p_reference text, p_by uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  insert into public.enc_wallet_ledger (partner_id, livemode, amount_ngn, kind, reference, note, created_by)
  values (p_partner, p_live, p_amount, 'topup', p_reference, case when p_live then 'Top-up by Paystack' else 'Test top-up (Paystack test mode, not real money)' end, p_by)
  on conflict (reference) where reference is not null do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.enc_wallet_topup(uuid, boolean, bigint, text, uuid) from public, anon, authenticated;
grant execute on function public.enc_wallet_topup(uuid, boolean, bigint, text, uuid) to service_role;

-- Finance or an admin records money received another way (e.g. bank transfer), or corrects a balance.
create or replace function public.enc_wallet_adjust(p_partner uuid, p_amount bigint, p_note text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare bal bigint;
begin
  if not public.enc_has_role('finance') then raise exception 'Only finance or an admin can change a wallet'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000000 then raise exception 'Enter an amount between ₦1 and ₦100,000,000'; end if;
  if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Add a note, e.g. the bank transfer reference'; end if;
  if not exists (select 1 from public.enc_partners where id = p_partner) then raise exception 'Partner not found'; end if;
  perform 1 from public.enc_partners where id = p_partner for update;
  select coalesce(sum(amount_ngn), 0) into bal from public.enc_wallet_ledger where partner_id = p_partner and livemode;
  if bal + p_amount < 0 then raise exception 'That would take the balance below ₦0'; end if;
  insert into public.enc_wallet_ledger (partner_id, livemode, amount_ngn, kind, note, created_by)
  values (p_partner, true, p_amount, 'adjustment', left(trim(p_note), 300), (select auth.uid()));
  return bal + p_amount;
end $$;
revoke all on function public.enc_wallet_adjust(uuid, bigint, text) from public, anon;
grant execute on function public.enc_wallet_adjust(uuid, bigint, text) to authenticated;

-- When finance marks a wallet-paid registration refunded, the money goes back to the wallet.
create or replace function public.enc_wallet_refund_on_refund()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if new.payment_status = 'refunded' and old.payment_status is distinct from 'refunded' then
    select partner_id, amount_ngn into c from public.enc_wallet_ledger where filing_id = new.id and kind = 'charge';
    if found then
      insert into public.enc_wallet_ledger (partner_id, livemode, amount_ngn, kind, filing_id, note, created_by)
      values (c.partner_id, true, -c.amount_ngn, 'refund', new.id, 'Refund for ' || coalesce(new.title, 'registration'), (select auth.uid()))
      on conflict do nothing;
      insert into public.enc_filing_events (filing_id, kind, title, detail)
      values (new.id, 'payment', 'Refunded to wallet', '₦' || to_char(-c.amount_ngn, 'FM999,999,999') || ' back in the partner wallet');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists enc_wallet_refund on public.enc_filings;
create trigger enc_wallet_refund after update of payment_status on public.enc_filings
  for each row execute function public.enc_wallet_refund_on_refund();
