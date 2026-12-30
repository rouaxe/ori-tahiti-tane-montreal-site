-- Chaque matin à 9 h (heure d'hiver de Montréal), la base appelle la fonction « reminders » avec une clé que personne ne connaît.
-- Sauté sur un Postgres ordinaire, où ces extensions n'existent pas.
do $do$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then return; end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  if not exists (select 1 from vault.secrets where name = 'cron_key') then
    perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'cron_key');
  end if;
  execute $f$
    create or replace function public.is_cron_key(k text) returns boolean language sql stable security definer set search_path = '' as
    'select exists (select 1 from vault.decrypted_secrets s where s.name = ''cron_key'' and s.decrypted_secret = k)'
  $f$;
  revoke all on function public.is_cron_key(text) from public, anon, authenticated;
  grant execute on function public.is_cron_key(text) to service_role;
  perform cron.schedule('reminders', '0 14 * * *', $job$
    select net.http_post(url := 'https://abfhoywswdvchpltpgnt.supabase.co/functions/v1/reminders',
      headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_key')), body := '{}'::jsonb, timeout_milliseconds := 60000)
  $job$);
end $do$;
