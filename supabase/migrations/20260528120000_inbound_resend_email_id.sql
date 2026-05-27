-- Store Resend's own email id on inbound rows.
--
-- The webhook keyed rows on a fresh uuid and only kept the RFC Message-ID
-- header, so there was no way to re-fetch a message's body from Resend after
-- the fact. Persisting Resend's email_id makes the row self-describing:
-- backfills and idempotent re-processing can map straight back to the
-- /emails/receiving/{id} endpoint.
alter table inbound_emails add column if not exists resend_email_id text;
create index if not exists inbound_emails_resend_email_id_idx
  on inbound_emails (resend_email_id);
