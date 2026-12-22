-- MANUAL activation after reviewing the trial and applying the Vault migration.
-- The dedicated scheduler secret is generated inside Vault. Never place its value in this file.
-- This job dispatches explicit, short-lived generic tests only. No bill digest.
-- Idle ticks make no HTTP request.
do $$
begin
  if not exists(select 1 from vault.decrypted_secrets where name='finance_web_push_cron_secret' and length(decrypted_secret)>=32) then
    raise exception 'Configure the private finance_web_push_cron_secret in Vault first';
  end if;
end $$;
select cron.schedule(
  'finance-web-push-trial-every-minute',
  '* * * * *',
  $job$
  select net.http_post(
    url:='https://vxpufrahrnwmtgltjstd.supabase.co/functions/v1/finance-background-push',
    headers:=jsonb_build_object('Content-Type','application/json','x-finance-push-cron',
      (select decrypted_secret from vault.decrypted_secrets where name='finance_web_push_cron_secret' limit 1)),
    body:='{"action":"dispatch"}'::jsonb,
    timeout_milliseconds:=60000
  ) where exists (select 1 from public.finance_web_push_devices where enabled and test_status='queued' and test_due_at<=now());
  $job$
);
-- Stop without deleting anything:
-- select cron.unschedule('finance-web-push-trial-every-minute');
