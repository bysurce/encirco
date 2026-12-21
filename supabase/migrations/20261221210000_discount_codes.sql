-- Discount codes: admins (and finance) issue codes; customers and marketers enter one on Review and pay.
-- The code is checked when it's entered and again when payment is requested, which is where the price is set.
create table if not exists public.enc_discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{3,24}$'),
  kind text not null default 'percent' check (kind in ('percent', 'amount')),
  value int not null check (value > 0),
  applies_to text[] not null default '{}',            -- filing slugs; empty = every service
  max_uses int check (max_uses is null or max_uses > 0),
  once_per_customer boolean not null default true,
  starts_at timestamptz, ends_at timestamptz,
  active boolean not null default true,
  note text check (length(note) <= 200),
  created_by uuid, created_at timestamptz not null default now(),
  constraint enc_discount_pct check (kind <> 'percent' or value <= 100)
);
create table if not exists public.enc_discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.enc_discount_codes(id) on delete cascade,
  filing_id uuid not null unique references public.enc_filings(id) on delete cascade,
  user_id uuid not null, amount_ngn int not null, created_at timestamptz not null default now()
);
alter table public.enc_discount_codes enable row level security;
alter table public.enc_discount_redemptions enable row level security;
drop policy if exists "staff read codes" on public.enc_discount_codes;
create policy "staff read codes" on public.enc_discount_codes for select to authenticated using ((select public.enc_is_staff()));
drop policy if exists "finance write codes" on public.enc_discount_codes;
create policy "finance write codes" on public.enc_discount_codes for all to authenticated using ((select public.enc_has_role('finance'))) with check ((select public.enc_has_role('finance')));
drop policy if exists "staff read redemptions" on public.enc_discount_redemptions;
create policy "staff read redemptions" on public.enc_discount_redemptions for select to authenticated using ((select public.enc_is_staff()));
grant select, insert, update, delete on public.enc_discount_codes to authenticated;
grant select on public.enc_discount_redemptions to authenticated;

-- Is this code usable on this filing? Returns the code row, or raises a plain-English reason.
create or replace function public.enc_discount_check(p_code text, f public.enc_filings)
returns public.enc_discount_codes language plpgsql stable security definer set search_path to '' as $$
declare c public.enc_discount_codes; used int;
begin
  select * into c from public.enc_discount_codes where code = upper(trim(p_code));
  if c.id is null or not c.active then raise exception 'That code isn’t valid.'; end if;
  if c.starts_at is not null and now() < c.starts_at then raise exception 'That code isn’t active yet.'; end if;
  if c.ends_at is not null and now() > c.ends_at then raise exception 'That code has expired.'; end if;
  if cardinality(c.applies_to) > 0 and not (f.filing_slug = any (c.applies_to)) then raise exception 'That code doesn’t apply to this service.'; end if;
  select count(*) into used from public.enc_discount_redemptions where code_id = c.id and filing_id <> f.id;
  if c.max_uses is not null and used >= c.max_uses then raise exception 'That code has been used up.'; end if;
  if c.once_per_customer and exists (select 1 from public.enc_discount_redemptions r where r.code_id = c.id and r.user_id = f.owner_id and r.filing_id <> f.id) then raise exception 'You’ve already used that code.'; end if;
  return c;
end $$;
revoke all on function public.enc_discount_check(text, public.enc_filings) from public, anon, authenticated;

-- Customer: add or remove a code on their own unpaid filing.
create or replace function public.enc_apply_discount(p_filing uuid, p_code text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare f public.enc_filings; c public.enc_discount_codes;
begin
  select * into f from public.enc_filings where id = p_filing and owner_id = (select auth.uid()) for update;
  if f.id is null then raise exception 'Filing not found'; end if;
  if f.payment_status <> 'unpaid' then raise exception 'This filing has already been sent for payment.'; end if;
  if coalesce(trim(p_code), '') = '' then
    update public.enc_filings set data = coalesce(data, '{}'::jsonb) - 'discount' where id = f.id;
    return null;
  end if;
  c := public.enc_discount_check(p_code, f);
  update public.enc_filings set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('discount', jsonb_build_object('code', c.code, 'kind', c.kind, 'value', c.value)) where id = f.id;
  return jsonb_build_object('code', c.code, 'kind', c.kind, 'value', c.value);
end $$;
revoke all on function public.enc_apply_discount(uuid, text) from public, anon;
grant execute on function public.enc_apply_discount(uuid, text) to authenticated;

-- Payment request: plan discount first, then the code (checked again here), off the all-in total.
create or replace function public.enc_request_payment(p_filing uuid, p_method text)
returns text language plpgsql security definer set search_path to '' as $function$
declare f public.enc_filings; amt int; fee int := 0; off int := 0; rate numeric; n int; pr public.enc_filing_prices; dc public.enc_discount_codes; doff int := 0;
begin
  if p_method not in ('wallet', 'card', 'transfer') then raise exception 'Choose how to pay'; end if;
  select * into f from public.enc_filings where id = p_filing and owner_id = (select auth.uid()) for update;
  if f.id is null then raise exception 'Filing not found'; end if;
  if f.payment_status in ('awaiting', 'paid') then return f.payment_status; end if;
  amt := public.enc_filing_total(f.filing_slug, f.data);
  select * into pr from public.enc_filing_prices where slug = f.filing_slug;
  if amt is null then
    amt := coalesce(pr.total_ngn, 0) + greatest(0, least(1000000, coalesce((f.data->>'extras_ngn')::int, 0)));
  end if;
  if f.filing_slug = 'trademark' then
    fee := coalesce(pr.encirco_fee_ngn, 0) * greatest(1, least(45, coalesce(jsonb_array_length(case when jsonb_typeof(f.data->'classes') = 'array' then f.data->'classes' end), 0))) * case when f.data->>'mark_type' = 'combined' then 2 else 1 end;
  elsif f.filing_slug = 'annual-returns' then
    select count(distinct v #>> '{}') into n from jsonb_array_elements(case when jsonb_typeof(f.data->'years') = 'array' then f.data->'years' else '[]'::jsonb end) v;
    fee := 8000 * least(greatest(n, 1), 30);
  elsif f.filing_slug not in ('business-email', 'bank-account') then
    fee := coalesce(pr.encirco_fee_ngn, 0);
  end if;
  rate := public.enc_plan_rate(f.owner_id);
  if rate > 0 and fee > 0 then
    off := round(fee * rate)::int;
    amt := amt - ((fee + round(fee * 0.075)::int) - round((fee + round(fee * 0.075)::int) * (1 - rate))::int);
  end if;
  if jsonb_typeof(f.data->'discount') = 'object' then
    dc := public.enc_discount_check(f.data->'discount'->>'code', f);
    doff := case when dc.kind = 'percent' then round(amt * dc.value / 100.0)::int else least(dc.value, amt) end;
    amt := greatest(0, amt - doff);
    insert into public.enc_discount_redemptions (code_id, filing_id, user_id, amount_ngn) values (dc.id, f.id, f.owner_id, doff)
      on conflict (filing_id) do update set code_id = excluded.code_id, amount_ngn = excluded.amount_ngn;
  end if;
  if amt = 0 then
    update public.enc_filings set payment_status = 'paid', payment_method = 'wallet', amount_ngn = 0, paid_at = now(), updated_at = now(),
           data = coalesce(data, '{}'::jsonb) || case when doff > 0 then jsonb_build_object('discount_ngn', doff) else '{}'::jsonb end where id = f.id;
    return 'paid';
  end if;
  update public.enc_filings set payment_status = 'awaiting', payment_method = p_method, amount_ngn = amt, updated_at = now(),
         data = coalesce(data, '{}'::jsonb) || case when off > 0 then jsonb_build_object('plan_discount_ngn', off) else '{}'::jsonb end || case when doff > 0 then jsonb_build_object('discount_ngn', doff) else '{}'::jsonb end
   where id = f.id;
  insert into public.enc_filing_events (filing_id, kind, title, detail)
  values (f.id, 'payment', 'Payment requested', 'Waiting for Encirco to confirm ' || p_method || ' payment'
          || case when off > 0 then ' · plan discount ₦' || to_char(off, 'FM999,999,999') else '' end
          || case when doff > 0 then ' · code ' || dc.code || ' −₦' || to_char(doff, 'FM999,999,999') else '' end);
  return 'awaiting';
end $function$;
