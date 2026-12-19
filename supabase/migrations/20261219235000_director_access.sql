-- Directors run the company, so once an invited director has added their details they can see the company:
-- the business, its filings and activity, and its documents. They can't edit or pay; the owner keeps that.
-- Shareholders who are not directors still only see their own entry and the registration summary.

create or replace function public.enc_director_business_ids()
returns uuid[] language sql security definer set search_path to '' stable as $$
  select coalesce(array_agg(distinct f.business_id) filter (where f.business_id is not null), '{}')
    from public.enc_person_invites v join public.enc_filings f on f.id = v.filing_id
   where v.user_id = (select auth.uid()) and v.status = 'submitted'
     and exists (select 1 from jsonb_array_elements(coalesce(f.data -> 'directors', '[]'::jsonb)) x(p)
                  where x.p ->> 'id' = v.person_id and x.p ->> 'role' ilike '%director%');
$$;
create or replace function public.enc_director_filing_ids()
returns uuid[] language sql security definer set search_path to '' stable as $$
  select coalesce(array_agg(distinct f.id), '{}')
    from public.enc_filings f
   where f.business_id = any (public.enc_director_business_ids())
      or f.id in (select v.filing_id from public.enc_person_invites v join public.enc_filings g on g.id = v.filing_id
                   where v.user_id = (select auth.uid()) and v.status = 'submitted'
                     and exists (select 1 from jsonb_array_elements(coalesce(g.data -> 'directors', '[]'::jsonb)) x(p)
                                  where x.p ->> 'id' = v.person_id and x.p ->> 'role' ilike '%director%'));
$$;
revoke all on function public.enc_director_business_ids(), public.enc_director_filing_ids() from public, anon;
grant execute on function public.enc_director_business_ids(), public.enc_director_filing_ids() to authenticated;

drop policy if exists "directors read business" on public.enc_businesses;
create policy "directors read business" on public.enc_businesses for select to authenticated
  using (id = any ((select public.enc_director_business_ids())));
drop policy if exists "directors read filings" on public.enc_filings;
create policy "directors read filings" on public.enc_filings for select to authenticated
  using (id = any ((select public.enc_director_filing_ids())));
drop policy if exists "directors read filing events" on public.enc_filing_events;
create policy "directors read filing events" on public.enc_filing_events for select to authenticated
  using (filing_id = any ((select public.enc_director_filing_ids())));
drop policy if exists "directors read documents" on public.enc_documents;
create policy "directors read documents" on public.enc_documents for select to authenticated
  using (business_id = any ((select public.enc_director_business_ids())) or filing_id = any ((select public.enc_director_filing_ids())));
drop policy if exists "enc vault: directors read company files" on storage.objects;
create policy "enc vault: directors read company files" on storage.objects for select to authenticated
  using (bucket_id = 'enc-vault' and exists (
    select 1 from public.enc_documents d where d.path = storage.objects.name
       and (d.business_id = any ((select public.enc_director_business_ids())) or d.filing_id = any ((select public.enc_director_filing_ids())))));
