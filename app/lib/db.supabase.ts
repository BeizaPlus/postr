import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "./database.types";
import type {
  Attachment,
  Contact,
  Email,
  EmailStatus,
  InboundEmail,
  InboundAttachment,
  MemberRole,
  PostingSlot,
  Project,
  ResendDomain,
  SendMode,
  Sender,
  SenderWithDomain,
  Template,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from "./types";

type WsRow = Database["public"]["Tables"]["workspaces"]["Row"];
type WsUpd = Database["public"]["Tables"]["workspaces"]["Update"];
type MbrRow = Database["public"]["Tables"]["workspace_members"]["Row"];
type MbrUpd = Database["public"]["Tables"]["workspace_members"]["Update"];
type DomRow = Database["public"]["Tables"]["resend_domains"]["Row"];
type ProjRow = Database["public"]["Tables"]["projects"]["Row"];
type ProjUpd = Database["public"]["Tables"]["projects"]["Update"];
type SndRow = Database["public"]["Tables"]["senders"]["Row"];
type SlotRow = Database["public"]["Tables"]["posting_slots"]["Row"];
type SlotIns = Database["public"]["Tables"]["posting_slots"]["Insert"];
type SlotUpd = Database["public"]["Tables"]["posting_slots"]["Update"];
type TmplRow = Database["public"]["Tables"]["templates"]["Row"];
type TmplIns = Database["public"]["Tables"]["templates"]["Insert"];
type TmplUpd = Database["public"]["Tables"]["templates"]["Update"];
type CtRow = Database["public"]["Tables"]["contacts"]["Row"];
type CtIns = Database["public"]["Tables"]["contacts"]["Insert"];
type CtUpd = Database["public"]["Tables"]["contacts"]["Update"];
type TagRow = Database["public"]["Tables"]["contact_tags"]["Row"];
type AttRow = Database["public"]["Tables"]["attachments"]["Row"];
type AttIns = Database["public"]["Tables"]["attachments"]["Insert"];
type EmRow = Database["public"]["Tables"]["emails"]["Row"];
type EmIns = Database["public"]["Tables"]["emails"]["Insert"];
type EmUpd = Database["public"]["Tables"]["emails"]["Update"];

type InbRow = Database["public"]["Tables"]["inbound_emails"]["Row"];
type InbIns = Database["public"]["Tables"]["inbound_emails"]["Insert"];

type InvRow = Database["public"]["Tables"]["workspace_invites"]["Row"];

const toTs = (iso: string | null | undefined): number | undefined =>
  iso ? Date.parse(iso) : undefined;

const toIso = (ms: number | undefined | null): string | null =>
  ms ? new Date(ms).toISOString() : null;

const uid = () => crypto.randomUUID();

function base64ToBlob(base64: string, type: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export function mapWorkspace(row: WsRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    timezone: row.timezone,
    quietHoursStart: row.quiet_hours_start ?? undefined,
    quietHoursEnd: row.quiet_hours_end ?? undefined,
    dailySendCap: row.daily_send_cap ?? undefined,
    resendConnected: row.resend_connected_at !== null,
  };
}

export function mapWorkspaceMember(row: MbrRow): WorkspaceMember {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    userId: row.user_id,
    role: row.role as MemberRole,
    displayName: undefined,
    email: undefined,
  };
}

export function mapWorkspaceInvite(row: InvRow): WorkspaceInvite {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    email: row.email,
    role: row.role as MemberRole,
    invitedBy: row.invited_by,
    expiresAt: Date.parse(row.expires_at),
    acceptedAt: row.accepted_at ? Date.parse(row.accepted_at) : undefined,
    createdAt: Date.parse(row.created_at),
  };
}

export function mapResendDomain(row: DomRow): ResendDomain {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    region: row.region ?? undefined,
    status: row.status as ResendDomain["status"],
    refreshedAt: Date.parse(row.refreshed_at),
  };
}

export function mapProject(row: ProjRow): Project {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    color: row.color,
    timezone: row.timezone,
    queuePaused: row.queue_paused,
  };
}

export function mapSender(row: SndRow): Sender {
  return {
    id: row.id,
    projectId: row.project_id,
    resendDomainId: row.resend_domain_id,
    fromName: row.from_name,
    fromLocalPart: row.from_local_part,
    replyTo: row.reply_to ?? undefined,
    signature: row.signature ?? undefined,
  };
}

export function mapSenderWithDomain(sender: Sender, domain?: ResendDomain): SenderWithDomain {
  return {
    ...sender,
    fromEmail: domain
      ? `${sender.fromLocalPart}@${domain.name}`
      : `${sender.fromLocalPart}@unknown`,
    domainStatus: domain?.status ?? "unverified",
  };
}

export function mapPostingSlot(row: SlotRow): PostingSlot {
  return {
    id: row.id,
    projectId: row.project_id,
    dayOfWeek: row.day_of_week as PostingSlot["dayOfWeek"],
    hour: row.hour,
    minute: row.minute,
  };
}

export function mapTemplate(row: TmplRow): Template {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    subject: row.subject,
    body: row.body,
  };
}

export function mapContact(row: CtRow, tags?: string[]): Contact {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    email: row.email,
    firstName: row.first_name ?? undefined,
    lastName: row.last_name ?? undefined,
    company: row.company ?? undefined,
    tags: tags ?? [],
    attrs: row.attrs as Record<string, string>,
    createdAt: Date.parse(row.created_at),
  };
}

export function mapEmail(row: EmRow, attachments: Attachment[] = []): Email {
  return {
    id: row.id,
    batchId: row.batch_id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    senderId: row.sender_id,
    recipient: row.recipient,
    recipientName: row.recipient_name ?? undefined,
    contactId: row.contact_id ?? undefined,
    subject: row.subject,
    body: row.body,
    attachments,
    status: row.status as EmailStatus,
    scheduledAt: toTs(row.scheduled_at),
    sentAt: toTs(row.sent_at),
    queuePosition: row.queue_position ?? undefined,
    failureReason: row.failure_reason ?? undefined,
    retryCount: row.retry_count,
    resendMessageId: row.resend_message_id ?? undefined,
    createdBy: row.created_by ?? undefined,
    createdAt: Date.parse(row.created_at),
    updatedAt: Date.parse(row.updated_at),
  };
}

export function mapAttachment(row: AttRow): Attachment {
  return {
    id: row.id,
    name: row.name,
    size: row.size,
  };
}

function mapInboundEmail(row: InbRow): InboundEmail {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    domainId: row.domain_id,
    fromEmail: row.from_email,
    fromName: row.from_name ?? undefined,
    toEmail: row.to_email,
    subject: row.subject,
    bodyHtml: row.body_html ?? undefined,
    bodyText: row.body_text ?? undefined,
    messageId: row.message_id ?? undefined,
    read: row.read,
    contactId: row.contact_id ?? undefined,
    attachments: [],
    receivedAt: new Date(row.received_at).getTime(),
    createdAt: new Date(row.created_at).getTime(),
  };
}

function inboundEmailRow(e: InboundEmail): InbIns {
  return {
    id: e.id,
    workspace_id: e.workspaceId,
    domain_id: e.domainId,
    from_email: e.fromEmail,
    from_name: e.fromName ?? null,
    to_email: e.toEmail,
    subject: e.subject,
    body_html: e.bodyHtml ?? null,
    body_text: e.bodyText ?? null,
    read: e.read,
    contact_id: e.contactId ?? null,
    received_at: new Date(e.receivedAt).toISOString(),
  };
}

function workspacePatch(patch: Partial<Workspace>): WsUpd {
  const db: WsUpd = {};
  if (patch.name !== undefined) db.name = patch.name;
  if (patch.slug !== undefined) db.slug = patch.slug;
  if (patch.timezone !== undefined) db.timezone = patch.timezone;
  if (patch.quietHoursStart !== undefined) db.quiet_hours_start = patch.quietHoursStart;
  if (patch.quietHoursEnd !== undefined) db.quiet_hours_end = patch.quietHoursEnd;
  if (patch.dailySendCap !== undefined) db.daily_send_cap = patch.dailySendCap;
  return db;
}

function projectPatch(patch: Partial<Project>): ProjUpd {
  const db: ProjUpd = {};
  if (patch.name !== undefined) db.name = patch.name;
  if (patch.color !== undefined) db.color = patch.color;
  if (patch.timezone !== undefined) db.timezone = patch.timezone;
  if (patch.queuePaused !== undefined) db.queue_paused = patch.queuePaused;
  return db;
}

function emailPatch(patch: Partial<Email>): EmUpd {
  const db: EmUpd = {};
  if (patch.recipient !== undefined) db.recipient = patch.recipient;
  if (patch.recipientName !== undefined) db.recipient_name = patch.recipientName;
  if (patch.subject !== undefined) db.subject = patch.subject;
  if (patch.body !== undefined) db.body = patch.body;
  if (patch.status !== undefined) db.status = patch.status;
  if (patch.scheduledAt !== undefined) db.scheduled_at = toIso(patch.scheduledAt);
  if (patch.sentAt !== undefined) db.sent_at = toIso(patch.sentAt);
  if (patch.failureReason !== undefined) db.failure_reason = patch.failureReason;
  if (patch.retryCount !== undefined) db.retry_count = patch.retryCount;
  if (patch.resendMessageId !== undefined) db.resend_message_id = patch.resendMessageId;
  return db;
}

function templatePatch(patch: Partial<Template>): TmplUpd {
  const db: TmplUpd = {};
  if (patch.name !== undefined) db.name = patch.name;
  if (patch.subject !== undefined) db.subject = patch.subject;
  if (patch.body !== undefined) db.body = patch.body;
  return db;
}

function contactPatch(patch: Partial<Contact>): CtUpd {
  const db: CtUpd = {};
  if (patch.email !== undefined) db.email = patch.email;
  if (patch.firstName !== undefined) db.first_name = patch.firstName;
  if (patch.lastName !== undefined) db.last_name = patch.lastName;
  if (patch.company !== undefined) db.company = patch.company;
  if (patch.attrs !== undefined) db.attrs = patch.attrs;
  return db;
}

function slotPatch(patch: Partial<PostingSlot>): SlotUpd {
  const db: SlotUpd = {};
  if (patch.dayOfWeek !== undefined) db.day_of_week = patch.dayOfWeek;
  if (patch.hour !== undefined) db.hour = patch.hour;
  if (patch.minute !== undefined) db.minute = patch.minute;
  return db;
}

export interface ComposeInput {
  projectId: string;
  senderId: string;
  recipients: { email: string; name?: string }[];
  subject: string;
  body: string;
  attachments: Attachment[];
  mode: SendMode;
  scheduledAt?: number;
  ids?: string[];
  batchId?: string;
}

/**
 * Resolve the next queue slot for a project, in UTC.
 *
 * dayOfWeek/hour/minute on posting_slots and quiet_hours_{start,end} on the
 * workspace are interpreted as UTC values. The browser-local clock is never
 * consulted — so the Composer (user's machine) and drain-queue (Supabase
 * server) compute the same answer.
 */
export function pureNextQueueSlotAt(
  slots: PostingSlot[],
  queued: Email[],
  quietHoursStart?: number,
  quietHoursEnd?: number,
  now: number = Date.now(),
): number {
  if (slots.length === 0) return now + 1000 * 60 * 60;
  const sorted = [...queued].sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0));
  let start = sorted.length > 0
    ? (sorted[sorted.length - 1].scheduledAt ?? now) + 1000 * 60
    : now;

  function skipQuietHours(candMs: number): number {
    if (quietHoursStart === undefined || quietHoursEnd === undefined) return candMs;
    const cd = new Date(candMs);
    const h = cd.getUTCHours();
    const m = cd.getUTCMinutes();
    const candMinutes = h * 60 + m;
    if (quietHoursStart <= quietHoursEnd) {
      if (candMinutes >= quietHoursStart * 60 && candMinutes < quietHoursEnd * 60) {
        cd.setUTCHours(quietHoursEnd, 0, 0, 0);
        if (cd.getTime() > start) start = cd.getTime();
        return cd.getTime();
      }
    } else {
      // Window wraps midnight, e.g. 22 → 7. End is on the next UTC day.
      if (candMinutes >= quietHoursStart * 60 || candMinutes < quietHoursEnd * 60) {
        cd.setUTCHours(quietHoursEnd, 0, 0, 0);
        cd.setUTCDate(cd.getUTCDate() + 1);
        if (cd.getTime() > start) start = cd.getTime();
        return cd.getTime();
      }
    }
    return candMs;
  }

  const startDate = new Date(start);
  for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
    const d = new Date(startDate);
    d.setUTCDate(d.getUTCDate() + dayOffset);
    const dow = d.getUTCDay();
    const daySlots = slots
      .filter((s) => s.dayOfWeek === dow)
      .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
    for (const slot of daySlots) {
      const cand = new Date(d);
      cand.setUTCHours(slot.hour, slot.minute, 0, 0);
      if (cand.getTime() > start) return skipQuietHours(cand.getTime());
    }
  }
  return skipQuietHours(start + 1000 * 60 * 60 * 24);
}

export interface DbAdapter {
  getWorkspace(id: string): Promise<Workspace | null>;
  updateWorkspace(id: string, patch: Partial<Workspace>): Promise<void>;
  createWorkspace(input: { id?: string; name: string; slug: string; timezone?: string; userId: string }): Promise<Workspace>;

  listMembers(workspaceId: string): Promise<WorkspaceMember[]>;
  listMembersByUser(userId: string): Promise<WorkspaceMember[]>;
  updateMemberRole(memberId: string, role: MemberRole): Promise<void>;
  removeMember(memberId: string): Promise<void>;

  // invites
  listInvites(workspaceId: string): Promise<WorkspaceInvite[]>;
  inviteMember(input: { workspaceId: string; email: string; role: MemberRole }): Promise<WorkspaceInvite>;
  revokeInvite(inviteId: string): Promise<void>;
  redeemInvite(token: string): Promise<{ workspaceId: string; role: MemberRole }>;

  listProjects(workspaceId?: string): Promise<Project[]>;
  getProject(id: string): Promise<Project | null>;
  createProject(input: { workspaceId: string; name: string; color?: string; timezone?: string }): Promise<Project>;
  updateProject(id: string, patch: Partial<Project>): Promise<void>;
  deleteProject(id: string): Promise<void>;

  listSenders(projectId: string): Promise<Sender[]>;
  getSender(id: string): Promise<Sender | null>;
  createSender(input: { id?: string; projectId: string; resendDomainId: string; fromName: string; fromLocalPart: string; replyTo?: string; signature?: string }): Promise<Sender>;
  deleteSender(id: string): Promise<void>;
  listSendersWithDomain(projectId: string): Promise<SenderWithDomain[]>;
  getSenderWithDomain(id: string): Promise<SenderWithDomain | null>;

  listSlots(projectId: string): Promise<PostingSlot[]>;
  upsertSlot(slot: Omit<PostingSlot, "id"> & { id?: string }): Promise<PostingSlot>;
  deleteSlot(id: string): Promise<void>;

  listTemplates(projectId: string): Promise<Template[]>;
  createTemplate(input: { id?: string; projectId: string; name: string; subject?: string; body?: string }): Promise<Template>;
  updateTemplate(id: string, patch: Partial<Template>): Promise<void>;
  deleteTemplate(id: string): Promise<void>;

  listContacts(workspaceId: string): Promise<Contact[]>;
  createContact(input: { id?: string; workspaceId: string; email: string; firstName?: string; lastName?: string; company?: string; tags?: string[]; attrs?: Record<string, unknown> }): Promise<Contact>;
  updateContact(id: string, patch: Partial<Contact>): Promise<void>;
  deleteContact(id: string): Promise<void>;

  listEmails(projectId: string, filters?: { status?: EmailStatus | "all"; query?: string }): Promise<Email[]>;
  getEmail(id: string): Promise<Email | null>;
  createBatch(input: ComposeInput): Promise<string[]>;
  updateEmail(id: string, patch: Partial<Email>): Promise<void>;
  deleteEmail(id: string): Promise<void>;
  sendEmailNow(emailId: string): Promise<void>;
  retryEmail(id: string): Promise<void>;
  cancelScheduled(id: string): Promise<void>;

  // inbound email
  fetchInboundEmails(workspaceId: string): Promise<InboundEmail[]>;
  createInboundEmail(email: InboundEmail): Promise<void>;
  markInboundRead(id: string): Promise<void>;
  inboundAttachmentUrl(attachmentId: string): Promise<string | null>;

  listDomains(workspaceId: string): Promise<ResendDomain[]>;
  queuedCount(projectId: string): Promise<number>;
  nextQueueSlotAt(projectId: string): Promise<number>;
}

export function createDbAdapter(sb: SupabaseClient<Database>): DbAdapter {
  async function fetchSlots(projectId: string): Promise<PostingSlot[]> {
    const { data } = await sb.from("posting_slots").select("*").eq("project_id", projectId);
    return (data ?? []).map(mapPostingSlot);
  }

  async function fetchAttachments(emailId: string): Promise<Attachment[]> {
    const { data } = await sb.from("attachments").select("*").eq("email_id", emailId);
    return (data ?? []).map(mapAttachment);
  }

  async function computeNextQueueSlot(projectId: string): Promise<number> {
    const [slots, project, queued] = await Promise.all([
      fetchSlots(projectId),
      sb.from("projects").select("*").eq("id", projectId).single().then((r) => (r.data ? mapProject(r.data) : null)),
      sb.from("emails").select("*").eq("project_id", projectId).eq("status", "queued").then((r) => (r.data ?? []).map((e: EmRow) => mapEmail(e))),
    ]);

    let quietHoursStart: number | undefined;
    let quietHoursEnd: number | undefined;
    if (project) {
      const { data: ws } = await sb.from("workspaces").select("quiet_hours_start, quiet_hours_end").eq("id", project.workspaceId).single();
      quietHoursStart = ws?.quiet_hours_start ?? undefined;
      quietHoursEnd = ws?.quiet_hours_end ?? undefined;
    }

    return pureNextQueueSlotAt(slots, queued, quietHoursStart, quietHoursEnd);
  }

  return {
    async getWorkspace(id) {
      const { data } = await sb.from("workspaces").select("*").eq("id", id).single();
      return data ? mapWorkspace(data) : null;
    },

    async updateWorkspace(id, patch) {
      await sb.from("workspaces").update(workspacePatch(patch)).eq("id", id);
    },

    async createWorkspace({ id, name, slug, timezone, userId }) {
      // Use the create-workspace edge function (bypasses RLS via service role)
      // instead of sb.from("workspaces").insert(). The SPA singleton client
      // can race the magic-link session restore, so the direct insert sometimes
      // arrives without a valid JWT and PostgREST rejects with auth.uid() = null.
      // The function verifies the caller's JWT internally and writes both the
      // workspace and the owner-membership row server-side.
      const { data, error } = await sb.functions.invoke<{
        ok: boolean;
        workspace?: Database["public"]["Tables"]["workspaces"]["Row"];
        reason?: string;
      }>("create-workspace", {
        body: { id, name, slug, timezone, userId },
      });
      if (error) throw error;
      if (!data?.ok || !data.workspace) {
        throw new Error(data?.reason ?? "create-workspace returned no row");
      }
      return mapWorkspace(data.workspace);
    },

    async listMembers(workspaceId) {
      const { data } = await sb.from("workspace_members").select("*").eq("workspace_id", workspaceId);
      return (data ?? []).map(mapWorkspaceMember);
    },

    async listMembersByUser(userId) {
      const { data } = await sb.from("workspace_members").select("*, workspaces(*)").eq("user_id", userId);
      return (data ?? []).map(mapWorkspaceMember);
    },

    async updateMemberRole(memberId, role) {
      await sb.from("workspace_members").update({ role } satisfies MbrUpd).eq("id", memberId);
    },

    async removeMember(memberId) {
      await sb.from("workspace_members").delete().eq("id", memberId);
    },

    async listInvites(workspaceId) {
      const { data } = await sb
        .from("workspace_invites")
        .select("*")
        .eq("workspace_id", workspaceId)
        .is("accepted_at", null)
        .order("created_at", { ascending: false });
      return (data ?? []).map(mapWorkspaceInvite);
    },

    async inviteMember({ workspaceId, email, role }) {
      const { data, error } = await sb.functions.invoke<{
        ok: boolean;
        inviteId?: string;
        expiresAt?: string;
        reason?: string;
      }>("invite-member", { body: { workspaceId, email, role } });
      if (error) throw error;
      if (!data?.ok || !data.inviteId) {
        throw new Error(data?.reason ?? "invite failed");
      }
      // The function inserts the row server-side; re-fetch to get a fully
      // populated invite (timestamps, etc.) without re-implementing mapping.
      const { data: row } = await sb
        .from("workspace_invites")
        .select("*")
        .eq("id", data.inviteId)
        .single();
      if (!row) throw new Error("invite row missing after insert");
      return mapWorkspaceInvite(row);
    },

    async revokeInvite(inviteId) {
      const { data, error } = await sb.functions.invoke<{
        ok: boolean;
        reason?: string;
      }>("revoke-invite", { body: { inviteId } });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.reason ?? "revoke failed");
    },

    async redeemInvite(token) {
      const { data, error } = await sb.functions.invoke<{
        ok: boolean;
        workspaceId?: string;
        role?: MemberRole;
        reason?: string;
      }>("redeem-invite", { body: { token } });
      if (error) throw error;
      if (!data?.ok || !data.workspaceId || !data.role) {
        throw new Error(data?.reason ?? "redeem failed");
      }
      return { workspaceId: data.workspaceId, role: data.role };
    },

    async listProjects(workspaceId) {
      let q = sb.from("projects").select("*");
      if (workspaceId) q = q.eq("workspace_id", workspaceId);
      const { data } = await q;
      return (data ?? []).map(mapProject);
    },

    async getProject(id) {
      const { data } = await sb.from("projects").select("*").eq("id", id).single();
      return data ? mapProject(data) : null;
    },

    async createProject({ workspaceId, name, color, timezone }) {
      const { data, error } = await sb.from("projects").insert({
        workspace_id: workspaceId, name, color: color ?? "#3b82f6", timezone: timezone ?? "UTC", queue_paused: false,
      } satisfies ProjUpd).select().single();
      if (error) throw error;
      return mapProject(data);
    },

    async updateProject(id, patch) {
      await sb.from("projects").update(projectPatch(patch)).eq("id", id);
    },

    async deleteProject(id) {
      // Schema FKs cascade: senders, posting_slots, templates, and emails
      // with project_id = id are all dropped server-side. The store mirrors
      // the same cascade locally so the optimistic UI matches.
      const { error } = await sb.from("projects").delete().eq("id", id);
      if (error) throw error;
    },

    async listSenders(projectId) {
      const { data } = await sb.from("senders").select("*").eq("project_id", projectId);
      return (data ?? []).map(mapSender);
    },

    async getSender(id) {
      const { data } = await sb.from("senders").select("*").eq("id", id).single();
      return data ? mapSender(data) : null;
    },

    async createSender({ id, projectId, resendDomainId, fromName, fromLocalPart, replyTo, signature }) {
      const insert: Database["public"]["Tables"]["senders"]["Insert"] = {
        project_id: projectId,
        resend_domain_id: resendDomainId,
        from_name: fromName,
        from_local_part: fromLocalPart,
        reply_to: replyTo ?? null,
        signature: signature ?? null,
        ...(id ? { id } : {}),
      };
      const { data, error } = await sb.from("senders").insert(insert).select().single();
      if (error) throw error;
      return mapSender(data);
    },

    async deleteSender(id) {
      await sb.from("senders").delete().eq("id", id);
    },

    async listSendersWithDomain(projectId) {
      const { data } = await sb.from("senders").select("*, resend_domains(*)").eq("project_id", projectId);
      return (data ?? []).map((row: any) => {
        const sender = mapSender(row);
        const domain = row.resend_domains ? mapResendDomain(row.resend_domains) : undefined;
        return mapSenderWithDomain(sender, domain);
      });
    },

    async getSenderWithDomain(id) {
      const { data } = await sb.from("senders").select("*, resend_domains(*)").eq("id", id).single();
      if (!data) return null;
      const sender = mapSender(data as any);
      const domain = (data as any).resend_domains ? mapResendDomain((data as any).resend_domains) : undefined;
      return mapSenderWithDomain(sender, domain);
    },

    async listSlots(projectId) {
      const { data } = await sb.from("posting_slots").select("*").eq("project_id", projectId);
      return (data ?? []).map(mapPostingSlot);
    },

    async upsertSlot(slot) {
      if (slot.id) {
        const { data } = await sb.from("posting_slots").update(slotPatch(slot)).eq("id", slot.id).select().single();
        if (data) return mapPostingSlot(data);
      }
      const { data, error } = await sb.from("posting_slots").insert({
        project_id: slot.projectId, day_of_week: slot.dayOfWeek, hour: slot.hour, minute: slot.minute,
      } satisfies SlotIns).select().single();
      if (error) throw error;
      return mapPostingSlot(data);
    },

    async deleteSlot(id) {
      await sb.from("posting_slots").delete().eq("id", id);
    },

    async listTemplates(projectId) {
      const { data } = await sb.from("templates").select("*").eq("project_id", projectId);
      return (data ?? []).map(mapTemplate);
    },

    async createTemplate({ id, projectId, name, subject, body }) {
      const insert: TmplIns = {
        project_id: projectId,
        name,
        subject: subject ?? "",
        body: body ?? "",
        ...(id ? { id } : {}),
      };
      const { data, error } = await sb.from("templates").insert(insert).select().single();
      if (error) throw error;
      return mapTemplate(data);
    },

    async updateTemplate(id, patch) {
      await sb.from("templates").update(templatePatch(patch)).eq("id", id);
    },

    async deleteTemplate(id) {
      await sb.from("templates").delete().eq("id", id);
    },

    async listContacts(workspaceId) {
      const { data } = await sb.from("contacts").select("*, contact_tags(*)").eq("workspace_id", workspaceId);
      return (data ?? []).map((row: any) =>
        mapContact(row, (row.contact_tags ?? []).map((t: TagRow) => t.tag)),
      );
    },

    async createContact({ id, workspaceId, email, firstName, lastName, company, tags, attrs }) {
      const insert: CtIns = {
        workspace_id: workspaceId,
        email,
        first_name: firstName ?? null,
        last_name: lastName ?? null,
        company: company ?? null,
        attrs: (attrs ?? {}) as Json,
        ...(id ? { id } : {}),
      };
      const { data, error } = await sb.from("contacts").insert(insert).select().single();
      if (error) throw error;
      if (tags && tags.length > 0) {
        const { error: tagErr } = await sb
          .from("contact_tags")
          .insert(tags.map((tag) => ({ contact_id: data.id, tag })));
        if (tagErr) throw tagErr;
      }
      return mapContact(data, tags);
    },

    async updateContact(id, patch) {
      await sb.from("contacts").update(contactPatch(patch)).eq("id", id);
    },

    async deleteContact(id) {
      await sb.from("contacts").delete().eq("id", id);
    },

    async listEmails(projectId, filters) {
      let q = sb.from("emails").select("*, attachments(*)").eq("project_id", projectId);
      if (filters?.status && filters.status !== "all") q = q.eq("status", filters.status);
      if (filters?.query) {
        const like = `%${filters.query}%`;
        q = q.or(`recipient.ilike.${like},subject.ilike.${like},body.ilike.${like}`);
      }
      q = q.order("created_at", { ascending: false });
      const { data } = await q;
      return (data ?? []).map((row: any) =>
        mapEmail(row, (row.attachments ?? []).map(mapAttachment)),
      );
    },

    async getEmail(id) {
      const { data } = await sb.from("emails").select("*, attachments(*)").eq("id", id).single();
      if (!data) return null;
      const row = data as any;
      return mapEmail(row, (row.attachments ?? []).map(mapAttachment));
    },

    async createBatch(input) {
      const batchId = input.batchId ?? uid();
      const nowIso = new Date().toISOString();

      // Look up project to resolve workspace_id. The schema requires it
      // (NOT NULL FK + RLS). Without this, every insert is rejected.
      const { data: project, error: projectErr } = await sb
        .from("projects")
        .select("workspace_id")
        .eq("id", input.projectId)
        .single();
      if (projectErr || !project) {
        throw projectErr ?? new Error(`project ${input.projectId} not found`);
      }
      const workspaceId = project.workspace_id;

      let status: EmRow["status"];
      let scheduledAt: string | null = null;

      if (input.mode === "now") status = "draft";
      else if (input.mode === "scheduled" && input.scheduledAt) {
        status = "scheduled";
        scheduledAt = new Date(input.scheduledAt).toISOString();
      } else if (input.mode === "queued") {
        status = "queued";
        scheduledAt = new Date(await computeNextQueueSlot(input.projectId)).toISOString();
      } else status = "draft";

      const rows: EmIns[] = input.recipients.map((r, i) => ({
        id: input.ids?.[i] ?? uid(),
        batch_id: batchId,
        workspace_id: workspaceId,
        project_id: input.projectId,
        sender_id: input.senderId,
        recipient: r.email,
        recipient_name: r.name ?? null,
        subject: input.subject,
        body: input.body,
        status,
        scheduled_at: scheduledAt,
        retry_count: 0,
        created_at: nowIso,
        updated_at: nowIso,
      }));

      const { data: inserted, error } = await sb.from("emails").insert(rows).select();
      if (error) throw error;
      const ids = (inserted ?? []).map((e: EmRow) => e.id);

      if (input.attachments.length > 0) {
        // Upload each attachment's binary to the email-attachments bucket
        // under <email_id>/<attachment_id>. We do this per recipient row so
        // a single bucket object is never shared across emails — keeps
        // delete-cascade simple and policy checks straightforward.
        const attRows: AttIns[] = [];
        for (const e of inserted ?? []) {
          for (const a of input.attachments) {
            const attId = uid();
            const path = `${e.id}/${attId}`;
            if (a.content) {
              const blob = base64ToBlob(a.content, a.type ?? "application/octet-stream");
              const { error: upErr } = await sb.storage
                .from("email-attachments")
                .upload(path, blob, {
                  contentType: a.type ?? "application/octet-stream",
                  upsert: false,
                });
              if (upErr) throw upErr;
            }
            attRows.push({
              id: attId,
              email_id: e.id,
              name: a.name,
              size: a.size,
              storage_path: path,
              content_type: a.type ?? null,
            });
          }
        }
        const { error: attErr } = await sb.from("attachments").insert(attRows);
        if (attErr) throw attErr;
      }

      if (input.mode === "now") {
        await Promise.all(
          ids.map(async (emailId) => {
            const { error: invokeErr } = await sb.functions.invoke("send-email", { body: { email_id: emailId } });
            if (invokeErr) {
              await sb
                .from("emails")
                .update({ status: "failed", failure_reason: `send invocation failed: ${invokeErr.message}` })
                .eq("id", emailId);
            }
          }),
        );
      }

      return ids;
    },

    async updateEmail(id, patch) {
      await sb.from("emails").update(emailPatch(patch)).eq("id", id);
    },

    async deleteEmail(id) {
      await sb.from("emails").delete().eq("id", id);
    },

    async sendEmailNow(emailId) {
      const { error } = await sb.functions.invoke("send-email", { body: { email_id: emailId } });
      if (error) {
        await sb.from("emails").update({ status: "failed", failure_reason: error.message }).eq("id", emailId);
      }
    },

    async retryEmail(id) {
      const { data } = await sb.from("emails").select("retry_count").eq("id", id).single();
      if (!data) return;
      // sent_at is the real send timestamp — do NOT overwrite on retry.
      await sb
        .from("emails")
        .update({
          failure_reason: null,
          retry_count: data.retry_count + 1,
        })
        .eq("id", id);
      const { error } = await sb.functions.invoke("send-email", { body: { email_id: id } });
      if (error) {
        await sb
          .from("emails")
          .update({ status: "failed", failure_reason: `retry invocation failed: ${error.message}` })
          .eq("id", id);
      }
    },

    async cancelScheduled(id) {
      await sb.from("emails").update({ status: "draft", scheduled_at: null }).eq("id", id);
    },

    async listDomains(workspaceId) {
      const { data } = await sb.from("resend_domains").select("*").eq("workspace_id", workspaceId);
      return (data ?? []).map(mapResendDomain);
    },

    async queuedCount(projectId) {
      const { count } = await sb.from("emails").select("*", { count: "exact", head: true }).eq("project_id", projectId).eq("status", "queued");
      return count ?? 0;
    },

    async nextQueueSlotAt(projectId) {
      return computeNextQueueSlot(projectId);
    },

    async fetchInboundEmails(workspaceId) {
      const { data } = await sb
        .from("inbound_emails")
        .select("*, inbound_attachments(*)")
        .eq("workspace_id", workspaceId)
        .order("received_at", { ascending: false });
      return (data ?? []).map((row: InbRow & { inbound_attachments?: Array<{ id: string; name: string; size: number; content_type: string | null }> }) => {
        const base = mapInboundEmail(row);
        base.attachments = (row.inbound_attachments ?? []).map((a) => ({
          id: a.id,
          name: a.name,
          size: a.size,
          type: a.content_type ?? undefined,
        }));
        return base;
      });
    },

    async createInboundEmail(email) {
      const { error } = await sb.from("inbound_emails").insert(inboundEmailRow(email));
      if (error) throw error;
    },

    async markInboundRead(id) {
      await sb.from("inbound_emails").update({ read: true }).eq("id", id);
    },

    async inboundAttachmentUrl(attachmentId) {
      const { data: att } = await sb
        .from("inbound_attachments")
        .select("storage_path")
        .eq("id", attachmentId)
        .maybeSingle();
      if (!att?.storage_path) return null;
      const { data: signed } = await sb.storage
        .from("inbound-attachments")
        .createSignedUrl(att.storage_path, 60 * 10);
      return signed?.signedUrl ?? null;
    },
  };
}
