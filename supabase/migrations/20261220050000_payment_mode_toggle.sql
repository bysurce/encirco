-- Test or real money for Paystack, switched by finance or an admin in the admin console.
create table if not exists public.enc_payment_config (
  id boolean primary key default true check (id),
  mode text not null default 'test' check (mode in ('test', 'live')),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into public.enc_payment_config (id, mode) values (true, 'test') on conflict (id) do nothing;
alter table public.enc_payment_config enable row level security;
drop policy if exists enc_payment_config_read on public.enc_payment_config;
create policy enc_payment_config_read on public.enc_payment_config for select to authenticated using (true);

create or replace function public.enc_set_payment_mode(p_mode text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.enc_has_role('finance') then raise exception 'Only finance or an admin can switch payments'; end if;
  if p_mode not in ('test', 'live') then raise exception 'Choose test or live'; end if;
  update public.enc_payment_config set mode = p_mode, updated_by = (select auth.uid()), updated_at = now() where id;
  return p_mode;
end $$;
revoke all on function public.enc_set_payment_mode(text) from public, anon;
grant execute on function public.enc_set_payment_mode(text) to authenticated;

alter table public.enc_paystack_pending add column if not exists mode text;
