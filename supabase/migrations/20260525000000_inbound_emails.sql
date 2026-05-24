-- Inbound email receiving support.
--
-- When Resend routes an inbound email via webhook (email.received), we
-- store it here. Separate from the outbound `emails` table since the
-- schemas are fundamentally different (inbound has no sender/project/batch).

create table inbound_emails (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  domain_id     text not null references resend_domains(id) on delete cascade,
  from_email    text not null,
  from_name     text,
  to_email      text not null,
  subject       text not null default '',
  body_html     text,
  body_text     text,
  read          boolean not null default false,
  contact_id    uuid references contacts(id) on delete set null,
  received_at   timestamptz not null default now(),
  created_at    timestamptz not null default now()
);
create index inbound_emails_workspace_idx on inbound_emails(workspace_id, received_at desc);
create index inbound_emails_domain_idx on inbound_emails(domain_id);

create table inbound_attachments (
  id                uuid primary key default gen_random_uuid(),
  inbound_email_id  uuid not null references inbound_emails(id) on delete cascade,
  name              text not null,
  size              integer not null,
  content_type      text,
  storage_path      text not null
);
create index inbound_attachments_email_idx on inbound_attachments(inbound_email_id);

alter table inbound_emails enable row level security;
alter table inbound_attachments enable row level security;

create policy inbound_emails_select on inbound_emails
  for select using (is_workspace_member(workspace_id));

create policy inbound_emails_update on inbound_emails
  for update using (is_workspace_member(workspace_id));

create policy inbound_attachments_select on inbound_attachments
  for select using (
    exists (
      select 1 from inbound_emails
      where inbound_emails.id = inbound_attachments.inbound_email_id
        and is_workspace_member(inbound_emails.workspace_id)
    )
  );
