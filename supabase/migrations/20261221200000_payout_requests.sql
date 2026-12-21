-- Partners see every filing they're behind, and ask for their commission to be paid out; the admin approves it.
-- Commission life: pending (filing paid) -> approved (filing completed: "available") -> requested (in a payout request)
-- -> paid (admin approved the payout). A declined request puts the commission back to approved.

alter table public.enc_partner_commissions drop constraint if exists enc_partner_commissions_status_check;
alter table public.enc_partner_commissions add constraint enc_partner_commissions_status_check check (status in ('pending', 'approved', 'requested', 'paid'));
alter table public.enc_partner_commissions add column if not exists payout_id uuid;

create table if not exists public.enc_payout_requests (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.enc_partners(id) on delete cascade,
  amount_ngn bigint not null check (amount_ngn > 0),
  status text not null default 'requested' check (status in ('requested', 'paid', 'declined')),
  bank text, account_number text, account_name text,
  requested_by uuid, note text check (length(note) <= 500),
  decided_by uuid, decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists enc_payout_requests_partner on public.enc_payout_requests (partner_id, created_at desc);
alter table public.enc_payout_requests enable row level security;
drop policy if exists "partner read payouts" on public.enc_payout_requests;
create policy "partner read payouts" on public.enc_payout_requests for select to authenticated using (partner_id in (select public.enc_partner_ids()));
drop policy if exists "staff read payouts" on public.enc_payout_requests;
create policy "staff read payouts" on public.enc_payout_requests for select to authenticated using ((select public.enc_is_staff()));
grant select on public.enc_payout_requests to authenticated;

-- A filing completes: its commission becomes available.
create or replace function public.enc_commission_release()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update public.enc_partner_commissions set status = 'approved' where filing_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists enc_commission_release on public.enc_filings;
create trigger enc_commission_release after update of status on public.enc_filings for each row execute function public.enc_commission_release();
update public.enc_partner_commissions c set status = 'approved' from public.enc_filings f where f.id = c.filing_id and f.status = 'approved' and c.status = 'pending';

-- Partner: ask for everything available to be paid out.
create or replace function public.enc_request_payout(p_partner uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare po public.enc_partner_payouts; total bigint; rid uuid;
begin
  if not (p_partner in (select public.enc_partner_ids_active())) then raise exception 'You can’t request a payout for this partner.'; end if;
  if exists (select 1 from public.enc_payout_requests where partner_id = p_partner and status = 'requested') then raise exception 'You already have a payout request waiting. We’ll pay it before you can ask again.'; end if;
  select * into po from public.enc_partner_payouts where partner_id = p_partner;
  if po.partner_id is null then raise exception 'Add your payout bank account first.'; end if;
  select coalesce(sum(amount_ngn), 0) into total from public.enc_partner_commissions where partner_id = p_partner and status = 'approved';
  if total <= 0 then raise exception 'Nothing is available to pay out yet. Commission becomes available when a filing is completed.'; end if;
  insert into public.enc_payout_requests (partner_id, amount_ngn, bank, account_number, account_name, requested_by)
    values (p_partner, total, po.bank, po.account_number, po.account_name, (select auth.uid())) returning id into rid;
  update public.enc_partner_commissions set status = 'requested', payout_id = rid where partner_id = p_partner and status = 'approved';
  perform public.enc_mail_post(jsonb_build_object('type', 'payout_requested', 'record', (select to_jsonb(r) from public.enc_payout_requests r where r.id = rid)));
  return jsonb_build_object('id', rid, 'amount_ngn', total);
end $$;
revoke all on function public.enc_request_payout(uuid) from public, anon;
grant execute on function public.enc_request_payout(uuid) to authenticated;

-- Admin or finance: approve (paid) or decline a payout request.
create or replace function public.enc_decide_payout(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare r public.enc_payout_requests;
begin
  if not public.enc_has_role('finance') then raise exception 'Only admins and finance can approve payouts.'; end if;
  select * into r from public.enc_payout_requests where id = p_request for update;
  if r.id is null or r.status <> 'requested' then raise exception 'This payout request was already handled.'; end if;
  update public.enc_payout_requests set status = case when p_approve then 'paid' else 'declined' end, decided_by = (select auth.uid()), decided_at = now(), note = nullif(left(trim(coalesce(p_note, '')), 500), '') where id = r.id;
  if p_approve then
    update public.enc_partner_commissions set status = 'paid', paid_at = now() where payout_id = r.id;
  else
    update public.enc_partner_commissions set status = 'approved', payout_id = null where payout_id = r.id;
  end if;
  perform public.enc_mail_post(jsonb_build_object('type', 'payout_decided', 'record', (select to_jsonb(x) from public.enc_payout_requests x where x.id = r.id)));
end $$;
revoke all on function public.enc_decide_payout(uuid, boolean, text) from public, anon;
grant execute on function public.enc_decide_payout(uuid, boolean, text) to authenticated;

-- Clients: every filing the partner is behind (referred, filed in the portal, or made with their API key).
create or replace function public.enc_partner_referrals(p_partner uuid)
returns table(filing_id uuid, customer text, filing text, status text, payment_status text, amount_ngn integer, created_at timestamptz, paid_at timestamptz, mine boolean, business text)
language sql stable security definer set search_path to '' as $$
  select f.id, coalesce(nullif(trim(f.data -> 'customer' ->> 'name'), ''), nullif(trim(p.full_name), ''), 'Customer'), coalesce(fp.service, f.filing_slug), f.status, f.payment_status, f.amount_ngn, f.created_at, f.paid_at,
         f.owner_id in (select m.user_id from public.enc_partner_members m where m.partner_id = p_partner), coalesce(f.data -> 'cust_business' ->> 'name', f.data -> 'names' ->> 0, '')
    from public.enc_filings f
    left join public.enc_profiles p on p.id = f.owner_id
    left join public.enc_filing_prices fp on fp.slug = f.filing_slug
   where (f.referred_by = p_partner or f.partner_id = p_partner)
     and (exists (select 1 from public.enc_partner_members m where m.partner_id = p_partner and m.user_id = (select auth.uid())) or public.enc_is_staff())
   order by f.created_at desc
   limit 500;
$$;

-- Later the same day (applied in place): the Business column falls back to the business record or the filing title,
-- so SCUML filings for a customer's own business show its name.
