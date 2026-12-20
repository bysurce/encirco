-- Paystack payments are confirmed when the customer returns to encir.co. The live Paystack business's webhook
-- belongs to another product, so a background check settles payments whose customer closed the tab.
create extension if not exists pg_cron;

create table if not exists public.enc_paystack_pending (
  reference text primary key,
  kind text not null check (kind in ('filing', 'wallet')),
  filing_id uuid,
  partner_id uuid,
  amount_ngn bigint,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  checks int not null default 0,
  settled_at timestamptz,
  outcome text
);
create index if not exists enc_paystack_pending_open on public.enc_paystack_pending (created_at) where settled_at is null;
alter table public.enc_paystack_pending enable row level security;

-- Called by pg_cron: only wakes the paystack function when something is waiting.
create or replace function public.enc_paystack_reconcile_kick()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.enc_paystack_pending where settled_at is null and created_at > now() - interval '3 days' and created_at < now() - interval '2 minutes') then
    perform net.http_post(
      url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/paystack',
      body := jsonb_build_object('action', 'reconcile'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', public.enc_secret('enc_notify_secret')),
      timeout_milliseconds := 30000);
  end if;
end $$;
revoke all on function public.enc_paystack_reconcile_kick() from public, anon, authenticated;

select cron.schedule('enc-paystack-reconcile', '*/5 * * * *', $$select public.enc_paystack_reconcile_kick()$$);
