-- Welcome email: sent once, from "Chidera from Encirco", when a new user confirms their email.
-- Calls the encirco-email edge function with the same secret header as the other email triggers.
-- NOT APPLIED YET: needs the owner's go-ahead.

create or replace function public.enc_notify_welcome()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  secret text;
begin
  if old.email_confirmed_at is not null or new.email_confirmed_at is null then
    return new;
  end if;

  select decrypted_secret into secret from vault.decrypted_secrets where name = 'enc_notify_secret';
  begin
    perform net.http_post(
      url := 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/encirco-email',
      body := jsonb_build_object(
        'type', 'account_welcome',
        'record', jsonb_build_object(
          'id', new.id,
          'email', new.email,
          'full_name', nullif(left(new.raw_user_meta_data ->> 'full_name', 120), '')
        )
      ),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enc-secret', secret),
      timeout_milliseconds := 10000
    );
  exception when others then
    raise warning 'encirco welcome email failed: %', sqlerrm;
  end;
  return new;
end $$;

revoke execute on function public.enc_notify_welcome() from public, anon, authenticated;

drop trigger if exists enc_welcome_email on auth.users;
create trigger enc_welcome_email
  after update of email_confirmed_at on auth.users
  for each row execute function public.enc_notify_welcome();
