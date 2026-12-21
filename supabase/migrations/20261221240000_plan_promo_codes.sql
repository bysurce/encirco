-- Applied via apply_migration "plan_promo_codes" (+ in-place: p_plan may be null from Settings > Plans).
-- enc_check_promo(code, plan): validates a discount code for plans (codes for every service or for 'plans') and keeps it
-- on the profile (onboarding.promo) so it's applied when plan billing goes live.
select 1;
