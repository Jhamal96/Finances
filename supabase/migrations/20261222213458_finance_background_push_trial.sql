-- Development trial only. Review against the target Finance project before applying.
-- No finance tables, existing policies, amounts, or account data are modified.
create table if not exists public.finance_web_push_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null,
  endpoint text not null unique check (length(endpoint) between 32 and 2048),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth_key text not null check (length(auth_key) between 20 and 30),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  test_requested_at timestamptz,
  test_due_at timestamptz,
  test_status text check (test_status is null or test_status in ('queued','sending','sent','failed','expired','canceled')),
  primary key (user_id, device_id)
);
alter table public.finance_web_push_devices enable row level security;
revoke all on table public.finance_web_push_devices from public, anon, authenticated;
grant select, insert, update, delete on public.finance_web_push_devices to service_role;
-- Service-only table. Browser requests are authorized in the Edge Function.
-- Reuse the Finance app's existing registration check; no financial payload is read.
create or replace function public.finance_push_authorized()
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select auth.uid() is not null and public.finance_household_registered()
$$;
revoke all on function public.finance_push_authorized() from public, anon;
grant execute on function public.finance_push_authorized() to authenticated;
