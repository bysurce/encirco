-- Helpers the API (service role) uses on behalf of a partner, plus: test-mode filings never email anyone.

create or replace function public.enc_notify()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare payload jsonb; secret text;
begin
  if tg_table_name = 'enc_filings' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    if not coalesce(new.livemode, true) then return new; end if; -- API test mode: no emails
    select jsonb_build_object('email', u.email, 'full_name', p.full_name, 'service', fp.service, 'total_ngn', fp.total_ngn, 'typical_time', fp.typical_time, 'business', b.name)
      into payload
      from auth.users u left join public.enc_profiles p on p.id = u.id
      left join public.enc_filing_prices fp on fp.slug = new.filing_slug
      left join public.enc_businesses b on b.id = new.business_id
     where u.id = new.owner_id;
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

-- Invite a person on an API filing (partner checked by the API). p_send=false in test mode: no email.
create or replace function public.enc_api_invite_person(p_partner uuid, p_filing uuid, p_person text, p_email text, p_send boolean)
returns uuid language plpgsql security definer set search_path to '' as $$
declare f public.enc_filings; i int; ppl jsonb; inv uuid; em text := lower(trim(p_email)); who text; secret text; ctx jsonb; pname text;
begin
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email'; end if;
  select * into f from public.enc_filings where id = p_filing and partner_id = p_partner for update;
  if f.id is null then raise exception 'not_found'; end if;
  ppl := coalesce(f.data -> 'directors', '[]'::jsonb);
  select (ord - 1)::int into i from jsonb_array_elements(ppl) with ordinality as x(p, ord) where x.p ->> 'id' = p_person;
  if i is null then raise exception 'person_not_found'; end if;
  update public.enc_person_invites set status = 'revoked' where filing_id = f.id and person_id = p_person and status = 'invited';
  insert into public.enc_person_invites (filing_id, owner_id, person_id, email) values (f.id, f.owner_id, p_person, em) returning id into inv;
  ppl := jsonb_set(ppl, array[i::text], (ppl -> i) || jsonb_build_object('email', em, 'invite', jsonb_build_object('id', inv, 'status', 'invited', 'at', now())));
  update public.enc_filings set data = jsonb_set(coalesce(data, '{}'::jsonb), '{directors}', ppl) where id = f.id;
  who := trim(coalesce(ppl -> i ->> 'first', '') || ' ' || coalesce(ppl -> i ->> 'last', ''));
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'invite', left('Invited ' || coalesce(nullif(who, ''), em) || ' to add their details', 200), em);
  if p_send then
    select name into pname from public.enc_partners where id = p_partner;
    ctx := jsonb_build_object('to', em, 'name', who, 'inviter', coalesce(pname, 'Your registration partner'), 'company', coalesce(f.data -> 'names' ->> 0, f.title),
      'role', coalesce(ppl -> i ->> 'role', 'Director'), 'kind', f.filing_slug, 'url', 'https://encir.co/dashboard/director/' || inv || '/');
    select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
    begin
      perform net.http_post(url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
        body := jsonb_build_object('type', 'person_invite', 'record', jsonb_build_object('id', inv), 'context', ctx),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret), timeout_milliseconds := 10000);
    exception when others then raise warning 'person invite email failed: %', sqlerrm; end;
  end if;
  return inv;
end $$;

-- Answer a query on an API filing (partner checked here).
create or replace function public.enc_api_answer_query(p_partner uuid, p_query uuid, p_text text, p_doc uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare q public.enc_filing_queries; f public.enc_filings; left_open int;
begin
  select * into q from public.enc_filing_queries where id = p_query for update;
  if q.id is null then raise exception 'not_found'; end if;
  select * into f from public.enc_filings where id = q.filing_id and partner_id = p_partner for update;
  if f.id is null then raise exception 'not_found'; end if;
  if q.status <> 'open' then raise exception 'query_not_open'; end if;
  if q.need = 'upload' and p_doc is null then raise exception 'document_required'; end if;
  if q.need = 'text' and coalesce(trim(p_text), '') = '' then raise exception 'text_required'; end if;
  if p_doc is not null and not exists (select 1 from public.enc_documents d where d.id = p_doc and d.filing_id = f.id) then raise exception 'document_not_found'; end if;
  if coalesce(trim(p_text), '') <> '' then update public.enc_filings set data = public.enc_query_apply(coalesce(data, '{}'::jsonb), q, left(trim(p_text), 500)) where id = f.id; end if;
  update public.enc_filing_queries set status = 'answered', answer_text = nullif(left(trim(coalesce(p_text, '')), 1000), ''), answer_doc = p_doc, answered_at = now() where id = q.id;
  insert into public.enc_filing_events (filing_id, kind, title, detail) values (f.id, 'query_reply', left('Answered: ' || q.label, 200), left(coalesce(nullif(trim(p_text), ''), 'Uploaded a document'), 2000));
  select count(*) into left_open from public.enc_filing_queries where filing_id = f.id and status = 'open';
  return jsonb_build_object('open', left_open);
end $$;

-- Is a name already in use on Encirco (another registration or business)? Compares without the Limited/Ltd suffix.
create or replace function public.enc_api_name_taken(p_name text)
returns boolean language sql security definer set search_path to '' stable as $$
  with n as (select regexp_replace(lower(trim(p_name)), '\s+(limited|ltd\.?|enterprises?)$', '') as k)
  select exists (select 1 from public.enc_businesses b, n where regexp_replace(lower(trim(b.name)), '\s+(limited|ltd\.?|enterprises?)$', '') = n.k and b.status = 'registered')
      or exists (select 1 from public.enc_name_checks c, n where c.status = 'reserved' and regexp_replace(lower(trim(coalesce(c.reserved_name, ''))), '\s+(limited|ltd\.?|enterprises?)$', '') = n.k);
$$;

revoke all on function public.enc_api_invite_person(uuid, uuid, text, text, boolean), public.enc_api_answer_query(uuid, uuid, text, uuid), public.enc_api_name_taken(text) from public, anon, authenticated;

grant execute on function public.enc_api_invite_person(uuid, uuid, text, text, boolean), public.enc_api_answer_query(uuid, uuid, text, uuid), public.enc_api_name_taken(text), public.enc_api_housekeeping(), public.enc_filing_total(text, jsonb), public.enc_query_apply(jsonb, public.enc_filing_queries, text), public.enc_api_emit(text, uuid, jsonb) to service_role;

-- draft -> submitted is emitted once by the API's submit endpoint, so the trigger skips it (no duplicate webhook).
create or replace function public.enc_api_filing_events()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.partner_id is null then return new; end if;
  if new.status is distinct from old.status and not (old.status = 'draft' and new.status = 'submitted') then
    perform public.enc_api_emit('incorporation.' || case new.status when 'in_review' then 'filed' when 'query' then 'query_raised' else new.status end, new.id, jsonb_build_object('previous_status', old.status));
  end if;
  if new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
    perform public.enc_api_emit('incorporation.paid', new.id, '{}'::jsonb);
  end if;
  if new.registry_ref is distinct from old.registry_ref and new.registry_ref is not null and new.status = old.status then
    perform public.enc_api_emit('incorporation.updated', new.id, '{}'::jsonb);
  end if;
  return new;
end $$;
