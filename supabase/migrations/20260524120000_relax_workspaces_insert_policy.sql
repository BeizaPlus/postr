-- Relax workspaces INSERT RLS policy.
--
-- The previous policy required created_by = auth.uid(), but the app's
-- client-side adapter sets created_by from the Zustand store's currentUserId,
-- which doesn't always match the JWT's auth.uid() due to timing between
-- the auth callback and the onboarding page.
--
-- The trigger workspaces_auto_owner already handles inserting the correct
-- workspace_members row using auth.uid() directly, so the policy just needs
-- to gate on authentication.

drop policy if exists workspaces_insert on workspaces;
create policy workspaces_insert on workspaces
  for insert with check (auth.uid() is not null);
