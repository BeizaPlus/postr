-- Storage buckets for email attachments.
--
-- Two private buckets:
--   email-attachments    — outbound, uploaded by the composer client
--   inbound-attachments  — inbound, written only by the resend-webhook
--                          edge function (service role)
--
-- Object paths follow `<email_id>/<attachment_id>` so RLS can scope by
-- the parent email's workspace via a join.

insert into storage.buckets (id, name, public)
values
  ('email-attachments', 'email-attachments', false),
  ('inbound-attachments', 'inbound-attachments', false)
on conflict (id) do nothing;

-- Outbound: clients can read/insert attachments for emails in their workspace.
-- The first path segment is the email_id (uuid).
create policy "email_attachments_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'email-attachments'
    and exists (
      select 1 from emails e
      where e.id::text = split_part(name, '/', 1)
        and is_workspace_member(e.workspace_id)
    )
  );

create policy "email_attachments_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'email-attachments'
    and exists (
      select 1 from emails e
      where e.id::text = split_part(name, '/', 1)
        and is_workspace_member(e.workspace_id)
    )
  );

create policy "email_attachments_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'email-attachments'
    and exists (
      select 1 from emails e
      where e.id::text = split_part(name, '/', 1)
        and is_workspace_member(e.workspace_id)
    )
  );

-- Inbound: clients read only. Service role bypasses RLS, so no insert policy.
create policy "inbound_attachments_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'inbound-attachments'
    and exists (
      select 1 from inbound_emails ie
      where ie.id::text = split_part(name, '/', 1)
        and is_workspace_member(ie.workspace_id)
    )
  );
