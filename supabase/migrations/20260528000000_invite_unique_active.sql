-- Prevent two open invites to the same email for the same workspace.
-- Once accepted (accepted_at is not null) the row is historical and shouldn't
-- block a fresh invite if the member later leaves and is re-invited.
create unique index if not exists workspace_invites_active_email_idx
  on workspace_invites (workspace_id, lower(email))
  where accepted_at is null;
