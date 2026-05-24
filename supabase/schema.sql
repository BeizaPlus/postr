-- Postr — schema v2 (workspace-first)
-- Run via Supabase SQL editor or `supabase db push`.
--
-- Every row outside of `workspaces` / `workspace_members` is scoped to a
-- workspace and protected by RLS that checks workspace_members.

create extension if not exists "pgcrypto";

-- ─── enums ──────────────────────────────────────────────────────────────────

create type email_status as enum
  ('draft', 'queued', 'scheduled', 'sending', 'sent', 'delivered',
   'bounced', 'complained', 'failed');

create type domain_status as enum
  ('pending', 'verified', 'failed', 'unverified');

create type member_role as enum
  ('owner', 'admin', 'member', 'viewer');

create type suppression_reason as enum
  ('bounce', 'complaint', 'unsubscribe', 'manual');

-- ─── tenancy ────────────────────────────────────────────────────────────────

create table workspaces (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null,
  slug                   text not null unique,
  -- Resend connection state (we use a single env-level RESEND_API_KEY now;
  -- these timestamps just track whether the workspace has run the sync).
  resend_connected_at    timestamptz,
  resend_disconnected_at timestamptz,
  -- preferences
  timezone               text not null default 'UTC',
  quiet_hours_start      smallint check (quiet_hours_start between 0 and 23),
  quiet_hours_end        smallint check (quiet_hours_end between 0 and 23),
  daily_send_cap         integer,
  created_by             uuid references auth.users(id) on delete set null,
  created_at             timestamptz not null default now()
);

create table workspace_members (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         member_role not null default 'member',
  created_at   timestamptz not null default now(),
  unique (workspace_id, user_id)
);
create index workspace_members_user_idx on workspace_members(user_id);

create table workspace_invites (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email        text not null,
  role         member_role not null default 'member',
  token        text not null unique,
  invited_by   uuid not null references auth.users(id) on delete cascade,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index workspace_invites_workspace_idx on workspace_invites(workspace_id);
create index workspace_invites_email_idx on workspace_invites(email);

-- ─── Resend domain cache ────────────────────────────────────────────────────

create table resend_domains (
  id            text primary key,                  -- Resend's own ID
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  name          text not null,
  region        text,
  status        domain_status not null default 'pending',
  refreshed_at  timestamptz not null default now()
);
create index resend_domains_workspace_idx on resend_domains(workspace_id);

-- ─── projects, senders, posting slots, templates ────────────────────────────

create table projects (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  name          text not null,
  color         text not null default '#3b82f6',
  timezone      text not null default 'UTC',
  queue_paused  boolean not null default false,
  created_at    timestamptz not null default now()
);
create index projects_workspace_idx on projects(workspace_id);

create table senders (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade,
  resend_domain_id  text not null references resend_domains(id) on delete restrict,
  from_name         text not null,
  from_local_part   text not null,   -- "hello" in "hello@acme.co"
  reply_to          text,
  signature         text,
  created_at        timestamptz not null default now()
);
create index senders_project_idx on senders(project_id);

create table posting_slots (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  day_of_week   smallint not null check (day_of_week between 0 and 6),
  hour          smallint not null check (hour between 0 and 23),
  minute        smallint not null check (minute between 0 and 59)
);
create index posting_slots_project_idx on posting_slots(project_id);

create table templates (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  name        text not null,
  subject     text not null default '',
  body        text not null default '',
  created_at  timestamptz not null default now()
);
create index templates_project_idx on templates(project_id);

-- ─── contacts + suppression ────────────────────────────────────────────────

create table contacts (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  email         text not null,
  first_name    text,
  last_name     text,
  company       text,
  attrs         jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  unique (workspace_id, email)
);
create index contacts_workspace_idx on contacts(workspace_id);

create table contact_tags (
  contact_id uuid not null references contacts(id) on delete cascade,
  tag        text not null,
  primary key (contact_id, tag)
);

create table suppressions (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  email         text not null,
  reason        suppression_reason not null,
  created_at    timestamptz not null default now(),
  unique (workspace_id, email)
);
create index suppressions_workspace_idx on suppressions(workspace_id);

-- ─── emails + attachments ──────────────────────────────────────────────────

create table emails (
  id                 uuid primary key default gen_random_uuid(),
  batch_id           uuid not null,
  workspace_id       uuid not null references workspaces(id) on delete cascade,
  project_id         uuid not null references projects(id) on delete cascade,
  sender_id          uuid not null references senders(id) on delete restrict,
  recipient          text not null,
  recipient_name     text,
  contact_id         uuid references contacts(id) on delete set null,
  subject            text not null default '',
  body               text not null default '',
  status             email_status not null default 'draft',
  scheduled_at       timestamptz,
  sent_at            timestamptz,
  queue_position     integer,
  failure_reason     text,
  retry_count        integer not null default 0,
  resend_message_id  text,
  created_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index emails_workspace_status_idx on emails(workspace_id, status);
create index emails_project_status_idx   on emails(project_id, status);
create index emails_scheduled_idx
  on emails(scheduled_at)
  where status in ('scheduled', 'queued', 'sending');
create index emails_resend_message_idx on emails(resend_message_id);

create table attachments (
  id            uuid primary key default gen_random_uuid(),
  email_id      uuid not null references emails(id) on delete cascade,
  name          text not null,
  size          integer not null,
  storage_path  text not null,
  content_type  text
);
create index attachments_email_idx on attachments(email_id);

-- ─── inbound email receiving ────────────────────────────────────────────────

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
  message_id    text,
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

-- ─── audit log ──────────────────────────────────────────────────────────────

create table audit_log (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references workspaces(id) on delete cascade,
  actor_user_id   uuid references auth.users(id) on delete set null,
  action          text not null,
  target_table    text,
  target_id       text,
  meta            jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);
create index audit_log_workspace_idx on audit_log(workspace_id, created_at desc);

-- ─── triggers ──────────────────────────────────────────────────────────────

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger emails_set_updated_at
  before update on emails
  for each row execute function set_updated_at();

-- ─── RLS helpers ───────────────────────────────────────────────────────────
--
-- A user "belongs" to a workspace iff there's a workspace_members row for
-- (workspace_id, auth.uid()). We expose this as a SQL function so policies
-- stay one-liners.

create or replace function is_workspace_member(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from workspace_members
    where workspace_id = ws_id
      and user_id = auth.uid()
  );
$$;

create or replace function is_workspace_admin(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from workspace_members
    where workspace_id = ws_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

-- ─── RLS policies ──────────────────────────────────────────────────────────

alter table workspaces        enable row level security;
alter table workspace_members enable row level security;
alter table workspace_invites enable row level security;
alter table resend_domains    enable row level security;
alter table projects          enable row level security;
alter table senders           enable row level security;
alter table posting_slots     enable row level security;
alter table templates         enable row level security;
alter table contacts          enable row level security;
alter table contact_tags      enable row level security;
alter table suppressions      enable row level security;
alter table emails            enable row level security;
alter table attachments       enable row level security;
alter table audit_log         enable row level security;

-- workspaces:
--   read   — any member
--   update — admins/owners only
--   insert — any signed-in user (they are creating their own workspace);
--            paired with a trigger that auto-inserts them as 'owner'.
--   delete — owners only.
create policy workspaces_read on workspaces
  for select using (is_workspace_member(id));
-- Any authenticated user can create a workspace. created_by is informational —
-- the workspaces_auto_owner trigger below pins ownership to auth.uid() directly
-- so we don't need to enforce created_by = auth.uid() at the policy layer.
-- (Forcing the match also broke the integrations flow, where currentUserId in
-- the Zustand store can briefly diverge from the JWT during the auth/callback
-- → onboarding handoff.)
create policy workspaces_insert on workspaces
  for insert with check (auth.uid() is not null);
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

-- workspace_members:
--   read   — any member of the workspace
--   insert — admins/owners can add anyone, OR the user can insert their own
--            'owner' row for a workspace they just created (bootstrap case,
--            enforced by trigger below as well as policy).
--   update/delete — admins/owners.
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

-- After a workspace is created, automatically insert the creator as owner.
-- This makes the client onboarding flow a single insert; the membership row
-- happens server-side and is guaranteed to exist even if the client crashes.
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

-- workspace_invites: only admins can manage invites.
create policy invites_admin on workspace_invites
  for all using (is_workspace_admin(workspace_id))
  with check (is_workspace_admin(workspace_id));

-- Generic helper for plain "scoped through workspace_id" tables.
create policy resend_domains_member on resend_domains
  for all using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

create policy projects_member on projects
  for all using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

create policy contacts_member on contacts
  for all using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

create policy suppressions_member on suppressions
  for all using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

create policy emails_member on emails
  for all using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

create policy audit_log_member on audit_log
  for select using (is_workspace_member(workspace_id));

-- Senders / slots / templates: scoped via project.
create policy senders_via_project on senders
  for all using (
    exists (
      select 1 from projects p
      where p.id = senders.project_id and is_workspace_member(p.workspace_id)
    )
  ) with check (
    exists (
      select 1 from projects p
      where p.id = senders.project_id and is_workspace_member(p.workspace_id)
    )
  );

create policy slots_via_project on posting_slots
  for all using (
    exists (
      select 1 from projects p
      where p.id = posting_slots.project_id and is_workspace_member(p.workspace_id)
    )
  ) with check (
    exists (
      select 1 from projects p
      where p.id = posting_slots.project_id and is_workspace_member(p.workspace_id)
    )
  );

create policy templates_via_project on templates
  for all using (
    exists (
      select 1 from projects p
      where p.id = templates.project_id and is_workspace_member(p.workspace_id)
    )
  ) with check (
    exists (
      select 1 from projects p
      where p.id = templates.project_id and is_workspace_member(p.workspace_id)
    )
  );

create policy contact_tags_via_contact on contact_tags
  for all using (
    exists (
      select 1 from contacts c
      where c.id = contact_tags.contact_id and is_workspace_member(c.workspace_id)
    )
  ) with check (
    exists (
      select 1 from contacts c
      where c.id = contact_tags.contact_id and is_workspace_member(c.workspace_id)
    )
  );

-- attachments: scoped via the email's workspace.
create policy attachments_via_email on attachments
  for all using (
    exists (
      select 1 from emails e
      where e.id = attachments.email_id and is_workspace_member(e.workspace_id)
    )
  ) with check (
    exists (
      select 1 from emails e
      where e.id = attachments.email_id and is_workspace_member(e.workspace_id)
    )
  );
