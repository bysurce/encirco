-- Marketers file the whole registration for a customer from the Partner portal (through the API, signed in with their
-- portal session). The marketer pays by card or transfer; the customer only gets emails. The customer's contact lives
-- in enc_filings.data.customer; enc_notify passes it on so the email function writes to the customer as well.

-- Payment setup for a portal-filed registration (the marketer owns it and pays it, like a customer would).
create or replace function public.enc_api_request_payment_p(p_owner uuid, p_partner uuid, p_filing uuid)
returns text language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.enc_filings where id = p_filing and owner_id = p_owner and partner_id = p_partner) then raise exception 'not_found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', p_owner, 'role', 'authenticated')::text, true);
  return public.enc_request_payment(p_filing, 'card');
end $$;
revoke all on function public.enc_api_request_payment_p(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.enc_api_request_payment_p(uuid, uuid, uuid) to service_role;

create or replace function public.enc_notify()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare payload jsonb; secret text; cust jsonb; mk text; bank text;
begin
  if tg_table_name = 'enc_filings' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    if not coalesce(new.livemode, true) then return new; end if;
    select jsonb_build_object('email', u.email, 'full_name', p.full_name, 'service', fp.service, 'total_ngn', fp.total_ngn, 'typical_time', fp.typical_time, 'business', b.name)
      into payload
      from auth.users u left join public.enc_profiles p on p.id = u.id
      left join public.enc_filing_prices fp on fp.slug = new.filing_slug
      left join public.enc_businesses b on b.id = new.business_id
     where u.id = new.owner_id;
    -- Filed by a marketer for a customer: the customer hears about every step too.
    cust := case when jsonb_typeof(new.data -> 'customer') = 'object' then new.data -> 'customer' end;
    if cust is not null and coalesce(cust ->> 'email', '') <> '' and new.partner_id is not null then
      select pt.name, a.bank into mk, bank from public.enc_partners pt
        left join public.enc_marketer_applications a on a.partner_id = pt.id and a.status = 'approved'
       where pt.id = new.partner_id and pt.kind = 'reseller';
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
