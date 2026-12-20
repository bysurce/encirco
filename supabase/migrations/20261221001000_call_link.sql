-- encir.co/call redirects to this booking link; edit it in the admin console (Website & CMS → Site settings → Call URL).
insert into public.enc_site_settings (key, value, updated_at)
values ('call_url', 'https://calendar.app.google/iuQVzDKKAsk3wcP88', now())
on conflict (key) do update set value = excluded.value, updated_at = now();
