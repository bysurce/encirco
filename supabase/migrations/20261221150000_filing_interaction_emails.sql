-- Emails for every interaction on a filing, for the owner (customer or marketer) and, on marketer filings,
-- the customer: submitted and each status (enc_notify), plus payment received, each question from Queen,
-- the answer, the question sorted, and messages from Queen. Test filings email too, marked "[Test]".

create or replace function public.enc_filing_mail_ctx(f public.enc_filings)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare payload jsonb; cust jsonb; mk text; bank text;
begin
  select jsonb_build_object('email', u.email, 'full_name', p.full_name, 'service', fp.service, 'total_ngn', fp.total_ngn, 'typical_time', fp.typical_time,
      'business', coalesce(b.name, f.data -> 'cust_business' ->> 'name', f.data -> 'names' ->> 0))
    into payload
    from auth.users u left join public.enc_profiles p on p.id = u.id
    left join public.enc_filing_prices fp on fp.slug = f.filing_slug
    left join public.enc_businesses b on b.id = f.business_id
   where u.id = f.owner_id;
  cust := case when jsonb_typeof(f.data -> 'customer') = 'object' then f.data -> 'customer' end;
  if cust is not null and coalesce(cust ->> 'email', '') <> '' then
    select pt.name, a.bank into mk, bank from public.enc_partners pt
      join public.enc_partner_members m on m.partner_id = pt.id and m.user_id = f.owner_id
      left join public.enc_marketer_applications a on a.partner_id = pt.id and a.status = 'approved'
     where pt.id = coalesce(f.partner_id, f.referred_by) and pt.kind = 'reseller'
     limit 1;
    if mk is not null then
      payload := coalesce(payload, '{}'::jsonb) || jsonb_build_object('customer_email', cust ->> 'email', 'customer_name', cust ->> 'name', 'marketer', mk, 'bank', bank);
    end if;
  end if;
  return payload;
end $$;
revoke all on function public.enc_filing_mail_ctx(public.enc_filings) from public, anon, authenticated;

create or replace function public.enc_mail_post(payload jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email', body := payload,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
  exception when others then raise warning 'encirco email notify failed: %', sqlerrm; end;
end $$;
revoke all on function public.enc_mail_post(jsonb) from public, anon, authenticated;

create or replace function public.enc_notify()
returns trigger language plpgsql security definer set search_path to '' as $$
declare payload jsonb;
begin
  if tg_table_name = 'enc_filings' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    payload := jsonb_build_object('type', case when tg_op = 'INSERT' then 'filing_submitted' else 'filing_status' end, 'record', to_jsonb(new), 'context', public.enc_filing_mail_ctx(new));
  elsif tg_table_name = 'enc_contact_requests' then
    payload := jsonb_build_object('type', 'contact_request', 'record', to_jsonb(new));
  elsif tg_table_name = 'enc_newsletter_subscribers' then
    payload := jsonb_build_object('type', 'newsletter_welcome', 'record', to_jsonb(new));
  else
    return new;
  end if;
  perform public.enc_mail_post(payload);
  return new;
end $$;

create or replace function public.enc_filing_event_mail(p_kind text, p_filing uuid, p_extra jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare f public.enc_filings;
begin
  select * into f from public.enc_filings where id = p_filing;
  if f.id is null or f.status = 'draft' and p_kind <> 'paid' then return; end if;
  perform public.enc_mail_post(jsonb_build_object('type', 'filing_event', 'kind', p_kind, 'record', to_jsonb(f), 'context', public.enc_filing_mail_ctx(f), 'extra', p_extra));
end $$;
revoke all on function public.enc_filing_event_mail(text, uuid, jsonb) from public, anon, authenticated;

-- Payment received
create or replace function public.enc_mail_on_paid()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    perform public.enc_filing_event_mail('paid', new.id, jsonb_build_object('id', new.id, 'at', now()));
  end if;
  return new;
end $$;
drop trigger if exists enc_mail_paid on public.enc_filings;
create trigger enc_mail_paid after update of payment_status on public.enc_filings for each row execute function public.enc_mail_on_paid();

-- Questions from Queen: raised (or reopened), answered, sorted
create or replace function public.enc_mail_on_query()
returns trigger language plpgsql security definer set search_path to '' as $$
declare k text; x jsonb;
begin
  if tg_op = 'INSERT' then k := 'query';
  elsif new.status is distinct from old.status then
    k := case new.status when 'open' then 'query' when 'answered' then 'query_answered' when 'resolved' then 'query_resolved' end;
  end if;
  if k is null then return new; end if;
  x := jsonb_build_object('id', new.id, 'at', now(), 'label', new.label,
    'message', case when k = 'query_answered' then coalesce(new.answer_text, 'Uploaded a document') else new.message end);
  perform public.enc_filing_event_mail(k, new.filing_id, x);
  return new;
end $$;
drop trigger if exists enc_mail_query on public.enc_filing_queries;
create trigger enc_mail_query after insert or update of status on public.enc_filing_queries for each row execute function public.enc_mail_on_query();

-- Messages from Queen (the team replies as Queen)
create or replace function public.enc_mail_on_message()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.sender in ('staff', 'agent') and new.filing_id is not null then
    perform public.enc_filing_event_mail('message', new.filing_id, jsonb_build_object('id', new.id, 'at', new.created_at, 'message', left(new.body, 2000)));
  end if;
  return new;
end $$;
drop trigger if exists enc_mail_message on public.enc_messages;
create trigger enc_mail_message after insert on public.enc_messages for each row execute function public.enc_mail_on_message();
