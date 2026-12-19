-- Customers could not continue a new registration: saving a draft updates updated_at (and the type on the first step),
-- which authenticated users had no column grant for. Grant them, and only allow the type to change on an unpaid draft.
grant update (updated_at, filing_slug) on public.enc_filings to authenticated;
-- enc_filings_guard(): see the applied migration filings_customer_update_type_and_timestamp for the full function.
