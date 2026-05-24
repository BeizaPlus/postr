-- Audit fixes — 2026-05-23
--
-- 1. Drop obsolete per-workspace Resend key columns (single env-level key now).
-- 2. Allow self-onboarding: a signed-in user can create their own workspace
--    and become its first 'owner' member.
-- 3. Tighten member write policies (admin update / admin delete split).
-- 4. Add auto-owner trigger so workspace creation atomically establishes the
--    creator's membership.
--
-- Apply via Supabase SQL editor or `supabase db push`.

begin;

-- 1. drop obsolete columns
alter table workspaces drop column if exists resend_key_encrypted;
alter table workspaces drop column if exists resend_key_last4;

-- track who created the workspace (optional; used by RLS check)
alter table workspaces
  add column if not exists created_by uuid references auth.users(id) on delete set null;

-- 2/3. swap workspace + member policies
drop policy if exists workspaces_read on workspaces;
drop policy if exists workspaces_insert on workspaces;
drop policy if exists workspaces_update on workspaces;
drop policy if exists workspaces_delete on workspaces;

create policy workspaces_read on workspaces
  for select using (is_workspace_member(id));
create policy workspaces_insert on workspaces
  for insert with check (
    auth.uid() is not null
    and (created_by is null or created_by = auth.uid())
  );
create policy workspaces_update on workspaces
  for update using (is_workspace_admin(id)) with check (is_workspace_admin(id));
create policy workspaces_delete on workspaces
  for delete using (
    exists (
      select 1 from workspace_members
      where workspace_id = workspaces.id
        and user_id = auth.uid()
        and role = 'owner'
    )
  );

drop policy if exists members_read on workspace_members;
drop policy if exists members_admin_write on workspace_members;
drop policy if exists members_self_bootstrap_insert on workspace_members;
drop policy if exists members_admin_update on workspace_members;
drop policy if exists members_admin_delete on workspace_members;

create policy members_read on workspace_members
  for select using (is_workspace_member(workspace_id));
create policy members_self_bootstrap_insert on workspace_members
  for insert with check (
    is_workspace_admin(workspace_id)
    or (
      user_id = auth.uid()
      and role = 'owner'
      and not exists (
        select 1 from workspace_members m
        where m.workspace_id = workspace_members.workspace_id
      )
    )
  );
create policy members_admin_update on workspace_members
  for update using (is_workspace_admin(workspace_id))
  with check (is_workspace_admin(workspace_id));
create policy members_admin_delete on workspace_members
  for delete using (is_workspace_admin(workspace_id));

-- 4. trigger that auto-inserts the creator as 'owner'
create or replace function workspaces_auto_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    insert into workspace_members (workspace_id, user_id, role)
    values (new.id, auth.uid(), 'owner')
    on conflict (workspace_id, user_id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists workspaces_auto_owner_trg on workspaces;
create trigger workspaces_auto_owner_trg
  after insert on workspaces
  for each row execute function workspaces_auto_owner();

commit;
