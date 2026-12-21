-- Email the Encirco team (every admin + the team address) when a partner joins or applies.
create or replace function public.enc_mail_partner()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  perform public.enc_mail_post(jsonb_build_object('type', case tg_table_name when 'enc_partners' then 'partner_joined' else 'partner_application' end, 'record', to_jsonb(new)));
  return new;
end $$;
revoke all on function public.enc_mail_partner() from public, anon, authenticated;
drop trigger if exists enc_mail_partner_joined on public.enc_partners;
create trigger enc_mail_partner_joined after insert on public.enc_partners for each row execute function public.enc_mail_partner();
drop trigger if exists enc_mail_partner_application on public.enc_partner_applications;
create trigger enc_mail_partner_application after insert on public.enc_partner_applications for each row execute function public.enc_mail_partner();
