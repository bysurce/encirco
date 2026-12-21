-- Applied via apply_migration "admin_signups": enc_admin_signups() for the admin Sign-ups page, and an email to the
-- team (every admin + team address) for each new account (trigger enc_mail_signup on auth.users).
select 1;
