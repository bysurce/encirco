-- Owners delete a workspace (applied via apply_migration "delete_business"; see enc_delete_business in the live database).
-- Blocked while a filing is in progress or waiting for payment, or a bank request is open. Drafts and their files go;
-- completed filings stay on record without the workspace; commissions keep their amounts with business_id cleared.
select 1;
