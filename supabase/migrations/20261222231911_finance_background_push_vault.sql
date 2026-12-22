-- Keep the Web Push private key and scheduler secret in Supabase Vault.
-- No keys are returned to a browser or written into a source file.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name='finance_web_push_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'finance_web_push_cron_secret','Finance background push scheduler only');
  end if;
end $$;

create or replace function public.finance_push_runtime_config()
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object(
    'cronSecret',(select decrypted_secret from vault.decrypted_secrets where name='finance_web_push_cron_secret' limit 1),
    'publicKey',(select decrypted_secret from vault.decrypted_secrets where name='finance_web_push_vapid_public' limit 1),
    'privateKey',(select decrypted_secret from vault.decrypted_secrets where name='finance_web_push_vapid_private' limit 1)
  )
$$;
revoke all on function public.finance_push_runtime_config() from public, anon, authenticated;
grant execute on function public.finance_push_runtime_config() to service_role;

create or replace function public.finance_push_initialize_vapid(p_public text,p_private text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare have_public boolean; have_private boolean;
begin
  if p_public is null or p_private is null or p_public !~ '^B[A-Za-z0-9_-]{86}$' or p_private !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'Invalid Web Push key format';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('finance_web_push_vapid_v1',0));
  select exists(select 1 from vault.decrypted_secrets where name='finance_web_push_vapid_public') into have_public;
  select exists(select 1 from vault.decrypted_secrets where name='finance_web_push_vapid_private') into have_private;
  if have_public <> have_private then
    raise exception 'Incomplete existing Web Push key pair; refusing rotation';
  end if;
  if not have_public then
    perform vault.create_secret(p_public,'finance_web_push_vapid_public','Finance Web Push public key');
    perform vault.create_secret(p_private,'finance_web_push_vapid_private','Finance Web Push private key');
  end if;
  return public.finance_push_runtime_config();
end
$$;
revoke all on function public.finance_push_initialize_vapid(text,text) from public, anon, authenticated;
grant execute on function public.finance_push_initialize_vapid(text,text) to service_role;

-- Mirrors the verified finance_household_registered() predicate for a specific
-- queued user; also refuses banned accounts. Only the trusted sender may call it.
create or replace function public.finance_push_member_active(p_user uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select 1 from auth.users u
    where u.id=p_user and u.email is not null and length(btrim(u.email))>3
      and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()))
$$;
revoke all on function public.finance_push_member_active(uuid) from public, anon, authenticated;
grant execute on function public.finance_push_member_active(uuid) to service_role;
