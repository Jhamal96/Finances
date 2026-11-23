-- Money Strategy household foundation (candidate; apply only after staging RLS tests).
-- Isolated namespace by prefix. Does not modify legacy finance records or move funds.
create table public.finance_strategy_households (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.finance_strategy_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.finance_strategy_households(id) on delete cascade,
  inviter_id uuid not null references auth.users(id),
  invitee_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  unique(household_id, invitee_id),
  check (inviter_id <> invitee_id)
);
create table public.finance_strategy_members (
  household_id uuid not null references public.finance_strategy_households(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  joined_at timestamptz not null default now(),
  primary key(household_id, user_id)
);
create table public.finance_strategy_wallets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.finance_strategy_households(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  kind text not null check(kind in ('personal','shared')),
  label text not null check(length(trim(label)) between 1 and 80),
  created_at timestamptz not null default now()
);
create table public.finance_strategy_proposals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.finance_strategy_households(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  note text not null default '',
  created_at timestamptz not null default now()
);
create table public.finance_strategy_approvals (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.finance_strategy_proposals(id) on delete cascade,
  household_id uuid not null references public.finance_strategy_households(id) on delete cascade,
  approver_id uuid not null references auth.users(id),
  proposed_amount numeric(14,2) not null check (proposed_amount >= 0),
  decision text not null default 'pending' check(decision in ('pending','approved','declined')),
  decided_at timestamptz,
  unique(proposal_id,approver_id),
  check ((decision = 'pending' and decided_at is null) or (decision <> 'pending' and decided_at is not null))
);
create index on public.finance_strategy_members(user_id);
create index on public.finance_strategy_invitations(invitee_id);
create index on public.finance_strategy_wallets(household_id);
create index on public.finance_strategy_proposals(household_id);
create index on public.finance_strategy_approvals(approver_id);
alter table public.finance_strategy_households enable row level security;
alter table public.finance_strategy_invitations enable row level security;
alter table public.finance_strategy_members enable row level security;
alter table public.finance_strategy_wallets enable row level security;
alter table public.finance_strategy_proposals enable row level security;
alter table public.finance_strategy_approvals enable row level security;
revoke all on public.finance_strategy_households, public.finance_strategy_invitations,
  public.finance_strategy_members, public.finance_strategy_wallets,
  public.finance_strategy_proposals, public.finance_strategy_approvals from anon,authenticated;
grant select,insert on public.finance_strategy_households to authenticated;
grant select,insert on public.finance_strategy_invitations to authenticated;
grant select,insert on public.finance_strategy_members to authenticated;
grant select,insert on public.finance_strategy_wallets to authenticated;
grant select,insert on public.finance_strategy_proposals to authenticated;
grant select,insert on public.finance_strategy_approvals to authenticated;
grant update(decision,decided_at) on public.finance_strategy_approvals to authenticated;

create policy finance_strategy_household_read on public.finance_strategy_households
for select to authenticated using (
 owner_id = (select auth.uid()) or exists (
 select 1 from public.finance_strategy_members m
 where m.household_id = id and m.user_id = (select auth.uid()))
);
create policy finance_strategy_household_create on public.finance_strategy_households
for insert to authenticated with check (owner_id = (select auth.uid()));

create policy finance_strategy_invite_read on public.finance_strategy_invitations
for select to authenticated using (
 invitee_id = (select auth.uid()) or inviter_id = (select auth.uid())
);
create policy finance_strategy_invite_create on public.finance_strategy_invitations
for insert to authenticated with check (
 inviter_id = (select auth.uid()) and exists (
 select 1 from public.finance_strategy_households h
 where h.id=household_id and h.owner_id=(select auth.uid()))
);
create policy finance_strategy_member_read on public.finance_strategy_members
for select to authenticated using (
 user_id = (select auth.uid()) or exists (
 select 1 from public.finance_strategy_households h
 where h.id=household_id and h.owner_id=(select auth.uid()))
);
create policy finance_strategy_member_accept on public.finance_strategy_members
for insert to authenticated with check (
 user_id=(select auth.uid()) and exists (
 select 1 from public.finance_strategy_invitations i
 where i.household_id=household_id and i.invitee_id=(select auth.uid())
   and i.expires_at > now())
);
create policy finance_strategy_wallet_read on public.finance_strategy_wallets
for select to authenticated using (
 (kind='personal' and created_by=(select auth.uid())) or
 (kind='shared' and exists (
 select 1 from public.finance_strategy_households h
 where h.id=household_id))
);
create policy finance_strategy_wallet_create on public.finance_strategy_wallets
for insert to authenticated with check (
 created_by=(select auth.uid()) and exists (
 select 1 from public.finance_strategy_households h
 where h.id=household_id)
 and (kind='personal' or exists (
 select 1 from public.finance_strategy_households h
 where h.id=household_id and h.owner_id=(select auth.uid())))
);
create policy finance_strategy_proposal_read on public.finance_strategy_proposals
for select to authenticated using (
 exists (select 1 from public.finance_strategy_households h where h.id=household_id)
);
create policy finance_strategy_proposal_create on public.finance_strategy_proposals
for insert to authenticated with check (
 created_by=(select auth.uid()) and exists (
 select 1 from public.finance_strategy_households h
 where h.id=household_id and h.owner_id=(select auth.uid()))
);
create policy finance_strategy_approval_read on public.finance_strategy_approvals
for select to authenticated using (
 approver_id=(select auth.uid()) or exists (
 select 1 from public.finance_strategy_households h where h.id=household_id)
);
create policy finance_strategy_approval_create on public.finance_strategy_approvals
for insert to authenticated with check (
 exists (select 1 from public.finance_strategy_proposals p
 join public.finance_strategy_households h on h.id=p.household_id
 where p.id=proposal_id and p.household_id=household_id and h.owner_id=(select auth.uid()))
 and (approver_id=(select auth.uid()) or exists (
 select 1 from public.finance_strategy_members m
 where m.household_id=household_id and m.user_id=approver_id))
);
create policy finance_strategy_approval_decide on public.finance_strategy_approvals
for update to authenticated
using (approver_id=(select auth.uid()))
with check (approver_id=(select auth.uid()));

-- Before production: test as two real authenticated users + stranger + anon.
-- Verify invite-only membership, inability to alter another approval, and
-- duplicate/replay cases. Add proposal immutability and decision audit mechanism
-- before enabling financial workflows. Do not treat this candidate as deployed.
