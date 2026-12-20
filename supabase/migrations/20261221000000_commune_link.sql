-- encir.co/commune redirects to this URL; edit it in the admin console (Website & CMS → Site settings → Commune URL).
insert into public.enc_site_settings (key, value, updated_at)
values ('commune_url', 'https://chat.whatsapp.com/IklEzQhLLIM2i0vTdq9Y6v', now())
on conflict (key) do nothing;
