-- Staff can read team invites (Customer 360 > Team).
create policy "staff read invites" on public.enc_invites for select to authenticated using ((select enc_is_staff()));
-- Settings > Business could not save TIN, address or logo.
grant update (tin, address, logo_path) on public.enc_businesses to authenticated;
-- Free services (bank accounts) need no payment confirmation; see enc_request_payment / enc_on_paid in the live database.
