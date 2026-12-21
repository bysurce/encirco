-- Marketers earn 20% of each paid filing they bring in (the default for new marketers; set per marketer in the admin).
-- Existing marketers without a rate got 20%, and the one paid referral so far was credited (₦11,000 on ₦55,000).
-- Also: team emails when a partner joins or applies (enc_mail_partner triggers on enc_partners and enc_partner_applications).
update public.enc_site_settings set value = '20' where key = 'refer_commission_pct';
update public.enc_partners set commission_pct = 20 where kind = 'reseller' and commission_pct is null;
create or replace function public.enc_mail_partner()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  perform public.enc_mail_post(jsonb_build_object('type', case tg_table_name when 'enc_partners' then 'partner_joined' else 'partner_application' end, 'record', to_jsonb(new)));
  return new;
end $$;
drop trigger if exists enc_mail_partner_joined on public.enc_partners;
create trigger enc_mail_partner_joined after insert on public.enc_partners for each row execute function public.enc_mail_partner();
drop trigger if exists enc_mail_partner_application on public.enc_partner_applications;
create trigger enc_mail_partner_application after insert on public.enc_partner_applications for each row execute function public.enc_mail_partner();
