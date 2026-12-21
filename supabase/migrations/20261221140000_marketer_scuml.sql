-- SCUML filed by a marketer for a customer: the customer's business name lives in data.cust_business (applied with
-- in-place edits of enc_notify and enc_partner_referrals):
--   enc_notify:            business = coalesce(b.name, data->'cust_business'->>'name', data->'names'->>0)
--   enc_partner_referrals: business = coalesce(data->'cust_business'->>'name', data->'names'->>0, '')
select 1;
