-- Marketers file for customers in the normal Encirco app (same screens as customers), not a separate portal form.
-- A filing whose data.customer is set, owned by a member of an active reseller partner, belongs to that partner
-- (referred_by): it earns their commission and the customer gets every email. Nobody else can set referred_by.

create or replace function public.enc_filing_customer()
returns trigger language plpgsql security definer set search_path to '' as $$
declare staff boolean := current_user not in ('authenticated', 'anon') or coalesce(auth.role(), '') = 'service_role' or public.enc_is_staff();
        pid uuid;
begin
  if staff then return new; end if;
  if jsonb_typeof(new.data -> 'customer') = 'object' and coalesce(new.data -> 'customer' ->> 'email', '') <> '' then
    select m.partner_id into pid from public.enc_partner_members m join public.enc_partners p on p.id = m.partner_id
     where m.user_id = new.owner_id and p.kind = 'reseller' and p.status = 'active' order by m.created_at limit 1;
    if pid is null then
      new.data := new.data - 'customer';  -- only referral partners file for customers
    elsif tg_op = 'INSERT' or new.referred_by is null or new.referred_by = pid then
      new.referred_by := pid;
    end if;
  end if;
  if tg_op = 'UPDATE' and new.referred_by is distinct from old.referred_by and new.referred_by is distinct from pid then
    new.referred_by := old.referred_by;  -- customers can't move a filing to another partner
  end if;
  return new;
end $$;
drop trigger if exists enc_filing_customer on public.enc_filings;
create trigger enc_filing_customer before insert or update on public.enc_filings for each row execute function public.enc_filing_customer();

-- Customer emails: data.customer + a reseller the owner belongs to (via referred_by), as well as API/portal filings.
create or replace function public.enc_notify()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare payload jsonb; secret text; cust jsonb; mk text; bank text;
begin
  if tg_table_name = 'enc_filings' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    if not coalesce(new.livemode, true) then return new; end if;
    select jsonb_build_object('email', u.email, 'full_name', p.full_name, 'service', fp.service, 'total_ngn', fp.total_ngn, 'typical_time', fp.typical_time, 'business', coalesce(b.name, new.data -> 'names' ->> 0))
      into payload
      from auth.users u left join public.enc_profiles p on p.id = u.id
      left join public.enc_filing_prices fp on fp.slug = new.filing_slug
      left join public.enc_businesses b on b.id = new.business_id
     where u.id = new.owner_id;
    cust := case when jsonb_typeof(new.data -> 'customer') = 'object' then new.data -> 'customer' end;
    if cust is not null and coalesce(cust ->> 'email', '') <> '' then
      select pt.name, a.bank into mk, bank from public.enc_partners pt
        join public.enc_partner_members m on m.partner_id = pt.id and m.user_id = new.owner_id
        left join public.enc_marketer_applications a on a.partner_id = pt.id and a.status = 'approved'
       where pt.id = coalesce(new.partner_id, new.referred_by) and pt.kind = 'reseller'
       limit 1;
      if mk is not null then
        payload := coalesce(payload, '{}'::jsonb) || jsonb_build_object('customer_email', cust ->> 'email', 'customer_name', cust ->> 'name', 'marketer', mk, 'bank', bank);
      end if;
    end if;
    payload := jsonb_build_object('type', case when tg_op = 'INSERT' then 'filing_submitted' else 'filing_status' end, 'record', to_jsonb(new), 'context', payload);
  elsif tg_table_name = 'enc_contact_requests' then
    payload := jsonb_build_object('type', 'contact_request', 'record', to_jsonb(new));
  elsif tg_table_name = 'enc_newsletter_subscribers' then
    payload := jsonb_build_object('type', 'newsletter_welcome', 'record', to_jsonb(new));
  else
    return new;
  end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email', body := payload,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'encirco email notify failed: %', sqlerrm; end;
  return new;
end $function$;

-- The portal's customer list shows the customer's name for filings made for them.
create or replace function public.enc_partner_referrals(p_partner uuid)
returns table (filing_id uuid, customer text, filing text, status text, payment_status text, amount_ngn integer, created_at timestamptz, paid_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select f.id, coalesce(nullif(trim(f.data -> 'customer' ->> 'name'), ''), nullif(trim(p.full_name), ''), 'Customer'), coalesce(fp.service, f.filing_slug), f.status, f.payment_status, f.amount_ngn, f.created_at, f.paid_at
    from public.enc_filings f
    left join public.enc_profiles p on p.id = f.owner_id
    left join public.enc_filing_prices fp on fp.slug = f.filing_slug
   where f.referred_by = p_partner
     and (exists (select 1 from public.enc_partner_members m where m.partner_id = p_partner and m.user_id = (select auth.uid())) or public.enc_is_staff())
   order by f.created_at desc
   limit 500;
$$;

-- Marketers use the app to file, so joining also finishes their app set-up.
create or replace function public.enc_marketer_ready_app()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.role = 'owner' and exists (select 1 from public.enc_partners where id = new.partner_id and kind = 'reseller') then
    update public.enc_profiles set onboarded_at = coalesce(onboarded_at, now()), full_name = coalesce(nullif(trim(full_name), ''), new.name)
     where id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists enc_marketer_ready_app on public.enc_partner_members;
create trigger enc_marketer_ready_app after insert on public.enc_partner_members for each row execute function public.enc_marketer_ready_app();
