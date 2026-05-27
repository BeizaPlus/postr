import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { isSupabaseConfigured } from "./supabase";
import type {
  Attachment,
  Contact,
  Email,
  InboundEmail,
  MemberRole,
  PostingSlot,
  Project,
  ResendDomain,
  SendMode,
  Sender,
  SenderWithDomain,
  Session,
  Template,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from "./types";
import type { DbAdapter } from "./db.supabase";

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => Date.now();

const DEV_USER_ID = "u_dev_local";
const DEV_USER_EMAIL = "you@local.dev";

function seed() {
  const ws: Workspace = {
    id: "ws_default",
    name: "Acme Co.",
    slug: "acme",
    timezone: "Africa/Lagos",
    resendConnected: false,
  };
  const member: WorkspaceMember = {
    id: "wm_default",
    workspaceId: ws.id,
    userId: DEV_USER_ID,
    role: "owner",
    displayName: "You",
    email: DEV_USER_EMAIL,
  };
  const member2: WorkspaceMember = {
    id: "wm_segun",
    workspaceId: ws.id,
    userId: "u_segun",
    role: "admin",
    displayName: "Segun Adebayo",
    email: "segun@acme.co",
  };
  const member3: WorkspaceMember = {
    id: "wm_amara",
    workspaceId: ws.id,
    userId: "u_amara",
    role: "member",
    displayName: "Amara Nwosu",
    email: "amara@acme.co",
  };
  const member4: WorkspaceMember = {
    id: "wm_chidi",
    workspaceId: ws.id,
    userId: "u_chidi",
    role: "viewer",
    displayName: "Chidi Okonkwo",
    email: "chidi@acme.co",
  };
  const domains: ResendDomain[] = [
    {
      id: "rd_acme_co",
      workspaceId: ws.id,
      name: "acme.co",
      region: "us-east-1",
      status: "verified",
      refreshedAt: now(),
    },
    {
      id: "rd_postr_app",
      workspaceId: ws.id,
      name: "postr.app",
      region: "us-east-1",
      status: "verified",
      refreshedAt: now(),
    },
  ];

  const p1: Project = {
    id: "p_acme",
    workspaceId: ws.id,
    name: "Acme Outreach",
    color: "#3b82f6",
    timezone: "Africa/Lagos",
    queuePaused: false,
  };
  const p2: Project = {
    id: "p_newsletter",
    workspaceId: ws.id,
    name: "Monthly Newsletter",
    color: "#10b981",
    timezone: "Africa/Lagos",
    queuePaused: false,
  };
  const senders: Sender[] = [
    {
      id: "s_acme_main",
      projectId: p1.id,
      resendDomainId: domains[0].id,
      fromName: "Mickey at Acme",
      fromLocalPart: "mickey",
      replyTo: "mickey@acme.co",
      signature: "— Mickey\nAcme Co.",
    },
    {
      id: "s_news_main",
      projectId: p2.id,
      resendDomainId: domains[1].id,
      fromName: "Postr Newsletter",
      fromLocalPart: "hello",
      signature: "— The Postr team",
    },
  ];
  const slots: PostingSlot[] = [
    { id: uid(), projectId: p1.id, dayOfWeek: 1, hour: 9, minute: 0 },
    { id: uid(), projectId: p1.id, dayOfWeek: 3, hour: 14, minute: 0 },
    { id: uid(), projectId: p1.id, dayOfWeek: 5, hour: 10, minute: 30 },
  ];
  const templates: Template[] = [
    {
      id: uid(),
      projectId: p1.id,
      name: "Partnership intro",
      subject: "Quick intro — {{company}}",
      body: "Hi {{first_name}},\n\nI noticed {{company}} is doing great work in your space. We help teams like yours...\n\nWould a 15-minute call this week be useful?\n\n",
    },
  ];

  const t0 = now();

  const contacts: Contact[] = [
    {
      id: "c_damilare",
      workspaceId: ws.id,
      email: "damilare@yabaholdings.com",
      firstName: "Damilare",
      lastName: "Adegbite",
      company: "Yaba Holdings",
      tags: ["partner", "active"],
      attrs: {},
      createdAt: t0 - 1000 * 60 * 60 * 24 * 7,
    },
    {
      id: "c_ifeoma",
      workspaceId: ws.id,
      email: "ifeoma@lagosfreight.co",
      firstName: "Ifeoma",
      lastName: "Okafor",
      company: "Lagos Freight Co.",
      tags: ["client"],
      attrs: {},
      createdAt: t0 - 1000 * 60 * 60 * 24 * 14,
    },
  ];

  const emails: Email[] = [
    {
      id: uid(),
      batchId: "b1",
      workspaceId: ws.id,
      projectId: p1.id,
      senderId: senders[0].id,
      recipient: "damilare@yabaholdings.com",
      recipientName: "Damilare Adegbite",
      subject: "Q2 partnership proposal — renewed terms",
      body: "Hi Damilare,\n\nFollowing up on our call last Tuesday — I've put together the revised terms for the Q2 partnership.\n\n— Mickey",
      attachments: [],
      status: "delivered",
      sentAt: t0 - 1000 * 60 * 2,
      retryCount: 0,
      createdBy: DEV_USER_ID,
      createdAt: t0 - 1000 * 60 * 10,
      updatedAt: t0 - 1000 * 60 * 2,
    },
    {
      id: uid(),
      batchId: "b2",
      workspaceId: ws.id,
      projectId: p1.id,
      senderId: senders[0].id,
      recipient: "ifeoma@lagosfreight.co",
      recipientName: "Ifeoma Okafor",
      subject: "Invoice #INV-887 — net 30 reminder",
      body: "This is a gentle reminder regarding invoice INV-887.",
      attachments: [],
      status: "scheduled",
      scheduledAt: t0 + 1000 * 60 * 60,
      retryCount: 0,
      createdBy: DEV_USER_ID,
      createdAt: t0 - 1000 * 60 * 30,
      updatedAt: t0 - 1000 * 60 * 30,
    },
    {
      id: uid(),
      batchId: "b3",
      workspaceId: ws.id,
      projectId: p1.id,
      senderId: senders[0].id,
      recipient: "tunde@bakareandsons.com",
      recipientName: "Tunde Bakare",
      subject: "Re: warehouse lease — counter offer",
      body: "Thanks for the quick turnaround. After reviewing with the team,",
      attachments: [],
      status: "draft",
      retryCount: 0,
      createdBy: DEV_USER_ID,
      createdAt: t0 - 1000 * 60 * 18,
      updatedAt: t0 - 1000 * 60 * 18,
    },
  ];

  return {
    workspaces: [ws],
    members: [member, member2, member3, member4],
    invites: [] as WorkspaceInvite[],
    domains,
    projects: [p1, p2],
    senders,
    slots,
    templates,
    emails,
    contacts,
    inboundEmails: seedInbound(ws.id, senders[0].resendDomainId),
  };
}

function seedInbound(workspaceId: string, domainId: string): InboundEmail[] {
  const t0 = Date.now();
  return [
    {
      id: uid(),
      workspaceId,
      domainId,
      fromEmail: "damilare@yabaholdings.com",
      fromName: "Damilare Adegbite",
      toEmail: "hello@acme.co",
      subject: "Re: Q2 partnership proposal",
      bodyHtml: "<p>Thanks Mickey — looks good on our end. Will have legal review by Friday.</p>",
      bodyText: "Thanks Mickey — looks good on our end. Will have legal review by Friday.",
      messageId: "<q2-proposal-123@yabaholdings.com>",
      read: false,
      attachments: [],
      receivedAt: t0 - 1000 * 60 * 5,
      createdAt: t0 - 1000 * 60 * 5,
    },
    {
      id: uid(),
      workspaceId,
      domainId,
      fromEmail: "support@resend.com",
      fromName: "Resend Support",
      toEmail: "hello@acme.co",
      subject: "Welcome to Resend — domain verification",
      bodyHtml: "<p>Your domain <strong>acme.co</strong> has been verified. Welcome aboard!</p>",
      bodyText: "Your domain acme.co has been verified. Welcome aboard!",
      messageId: "<welcome-456@resend.com>",
      read: true,
      attachments: [],
      receivedAt: t0 - 1000 * 60 * 60 * 2,
      createdAt: t0 - 1000 * 60 * 60 * 2,
    },
    {
      id: uid(),
      workspaceId,
      domainId,
      fromEmail: "ifeoma@lagosfreight.co",
      fromName: "Ifeoma Okafor",
      toEmail: "billing@acme.co",
      subject: "Payment confirmation — INV-887",
      bodyHtml: "<p>Hi, just confirming that INV-887 has been paid. Receipt attached.</p>",
      bodyText: "Hi, just confirming that INV-887 has been paid. Receipt attached.",
      read: false,
      attachments: [
        { id: uid(), name: "receipt-887.pdf", size: 184320, type: "application/pdf" },
      ],
      receivedAt: t0 - 1000 * 60 * 60 * 48,
      createdAt: t0 - 1000 * 60 * 60 * 48,
    },
  ];
}

interface ComposeInput {
  projectId: string;
  senderId: string;
  recipients: { email: string; name?: string }[];
  subject: string;
  body: string;
  attachments: Attachment[];
  mode: SendMode;
  scheduledAt?: number;
}

interface State {
  // auth session (null = signed out, undefined = still loading)
  session: Session | null | undefined;
  setSession: (s: Session | null) => void;

  // convenience — currentUserId mirrors session.userId, defaults to the
  // dev user when no session has been resolved yet.
  currentUserId: string;

  // Supabase hydration
  supabaseHydrated: boolean;
  hydrateFromSupabase: (adapter: DbAdapter) => Promise<void>;

  // Supabase adapter reference (not persisted, used for write-through)
  _adapter: DbAdapter | null;
  setAdapter: (adapter: DbAdapter) => void;
  refreshEmails: (projectId: string) => Promise<void>;

  // Email IDs that have an in-flight optimistic insert. While an id is here,
  // refreshEmails will keep the local row even if the server hasn't returned
  // it yet — that prevents a poll tick from erasing a just-clicked Send.
  // Not persisted (the partialize hook strips it).
  pendingEmailIds: string[];

  // workspace data
  workspaces: Workspace[];
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  domains: ResendDomain[];
  projects: Project[];
  senders: Sender[];
  slots: PostingSlot[];
  templates: Template[];
  emails: Email[];
  contacts: Contact[];
  inboundEmails: InboundEmail[];

  activeWorkspaceId: string;
  setActiveWorkspace: (id: string) => void;

  activeProjectId: string;
  setActiveProject: (id: string) => void;

  sidebarCollapsed: boolean;
  toggleSidebar: () => void;

  // selectors
  activeWorkspace: () => Workspace | undefined;
  currentMember: () => WorkspaceMember | undefined;
  getProject: (id: string) => Project | undefined;
  getSender: (id: string) => Sender | undefined;
  getDomain: (id: string) => ResendDomain | undefined;
  senderWithDomain: (id: string) => SenderWithDomain | undefined;
  sendersForProject: (id: string) => SenderWithDomain[];
  projectsForActiveWorkspace: () => Project[];
  domainsForActiveWorkspace: () => ResendDomain[];
  templatesForProject: (id: string) => Template[];
  inboundEmailsForWorkspace: () => InboundEmail[];
  unreadInboundCount: () => number;

  // mutations
  createBatch: (input: ComposeInput) => string[];
  updateEmail: (id: string, patch: Partial<Email>) => void;
  deleteEmail: (id: string) => void;
  retryEmail: (id: string) => void;
  cancelScheduled: (id: string) => void;

  // inbound email mutations
  addInboundEmail: (email: InboundEmail) => void;
  markInboundRead: (id: string) => void;
  getInboundAttachmentUrl: (attachmentId: string) => Promise<string | null>;

  markResendConnected: () => void;

  createWorkspace: (input: {
    name: string;
    slug: string;
    timezone?: string;
    role?: MemberRole;
  }) => string;

  nextQueueSlotAt: (projectId: string) => number;
  queuedCount: (projectId: string) => number;

  // workspace mutations
  updateWorkspace: (id: string, patch: Partial<Workspace>) => void;

  // project mutations
  createProject: (input: { name: string; color?: string; timezone?: string }) => string;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  // sender mutations
  createSender: (input: { projectId: string; resendDomainId: string; fromName: string; fromLocalPart: string; replyTo?: string; signature?: string }) => string;
  deleteSender: (id: string) => void;

  // slot mutations
  upsertSlot: (slot: Omit<PostingSlot, "id"> & { id?: string }) => void;
  deleteSlot: (id: string) => void;

  // template mutations
  createTemplate: (input: { projectId: string; name: string; subject: string; body: string }) => Template;
  updateTemplate: (id: string, patch: Partial<Template>) => void;
  deleteTemplate: (id: string) => void;

  // contact mutations
  addContact: (input: Omit<Contact, "id" | "createdAt" | "workspaceId">) => Contact;
  updateContact: (id: string, patch: Partial<Contact>) => void;
  deleteContact: (id: string) => void;

  // team mutations
  inviteMember: (input: { email: string; role: MemberRole }) => Promise<WorkspaceInvite>;
  revokeInvite: (inviteId: string) => Promise<void>;
  redeemInvite: (token: string) => Promise<{ workspaceId: string; role: MemberRole }>;
  updateMemberRole: (memberId: string, role: MemberRole) => void;
  removeMember: (memberId: string) => void;
}

function joinSender(s: Sender, d?: ResendDomain): SenderWithDomain {
  return {
    ...s,
    fromEmail: d ? `${s.fromLocalPart}@${d.name}` : `${s.fromLocalPart}@unknown`,
    domainStatus: d?.status ?? "unverified",
  };
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      // Only seed local demo data + dev session when Supabase is NOT
      // configured. Against a real backend, starting with seed data + a
      // signed-in dev session would briefly show another tenant's UI
      // before the Supabase listener clears the session.
      const isLocalDev = !isSupabaseConfigured;
      const initial = isLocalDev
        ? seed()
        : {
            workspaces: [],
            members: [],
            invites: [],
            domains: [],
            projects: [],
            senders: [],
            slots: [],
            templates: [],
            emails: [],
            contacts: [],
            inboundEmails: [],
          };

      return {
        // `undefined` => still loading (useRequireAuth will wait, not redirect).
        // Local dev gets a real dev session; configured backend defers to the
        // Supabase auth listener in root.tsx.
        session: isLocalDev
          ? ({
              userId: DEV_USER_ID,
              email: DEV_USER_EMAIL,
              displayName: "You",
            } satisfies Session)
          : undefined,
        setSession: (s) => {
          // Clear cached data on explicit sign-out only.
          //
          // We deliberately do NOT clear on "currentUserId changed", because
          // `currentUserId` is excluded from persist — it always resets to
          // DEV_USER_ID on reload, and then the auth listener pushes the real
          // id back in. Treating that as a user-switch wipes the locally
          // persisted workspace + membership on every refresh, which traps
          // anyone whose Supabase-side onboarding write hasn't committed yet
          // into an /onboarding redirect loop.
          //
          // The same-browser-different-users case is handled by hydration:
          // listMembersByUser returns the new user's rows and overwrites,
          // and useRequireAuth reads from the freshly-hydrated members.
          if (s === null) {
            set({
              session: null,
              currentUserId: isSupabaseConfigured ? "" : DEV_USER_ID,
              supabaseHydrated: false,
              _adapter: null,
              workspaces: [],
              members: [],
              invites: [],
              domains: [],
              projects: [],
              senders: [],
              slots: [],
              templates: [],
              emails: [],
              contacts: [],
              inboundEmails: [],
              activeWorkspaceId: "",
              activeProjectId: "",
              pendingEmailIds: [],
            });
          } else {
            set({
              session: s,
              currentUserId: s.userId,
            });
          }
        },

        supabaseHydrated: false,
        _adapter: null,
        pendingEmailIds: [],
        setAdapter: (adapter) => set({ _adapter: adapter }),
        hydrateFromSupabase: async (adapter) => {
          // Always mark hydration complete on exit — including the "no
          // workspace yet" branch — so the UI doesn't get stuck on
          // "Loading your workspace…" for new sign-ups.
          try {
            const uid = get().currentUserId;
            // Guard against firing with the dev placeholder or empty id —
            // that would produce a PostgREST 400 (uuid cast error) and
            // leave the store in an undefined state.
            if (!uid || uid === DEV_USER_ID) {
              set({ _adapter: adapter });
              return;
            }
            const members = await adapter.listMembersByUser(uid);
            if (members.length === 0) {
              set({ _adapter: adapter });
              return;
            }

            const wsId = members[0].workspaceId;
            const [workspace, domains, projects, contacts, invites] = await Promise.all([
              adapter.getWorkspace(wsId),
              adapter.listDomains(wsId),
              adapter.listProjects(wsId),
              adapter.listContacts(wsId),
              // Invites are admin-only via RLS; non-admins silently get [].
              adapter.listInvites(wsId).catch(() => [] as WorkspaceInvite[]),
            ]);
            if (!workspace) {
              set({ _adapter: adapter, members });
              return;
            }

            set({ activeWorkspaceId: wsId });

            const projectIds = projects.map((p) => p.id);
            const [allSenders, allSlots, allTemplates, allEmails, inboundEmails] = await Promise.all([
              Promise.all(projectIds.map((pid) => adapter.listSenders(pid))),
              Promise.all(projectIds.map((pid) => adapter.listSlots(pid))),
              Promise.all(projectIds.map((pid) => adapter.listTemplates(pid))),
              Promise.all(projectIds.map((pid) => adapter.listEmails(pid))),
              adapter.fetchInboundEmails(wsId).catch(() => []),
            ]);

            set({
              workspaces: [workspace],
              members: members.filter((m) => m.workspaceId === wsId),
              invites,
              domains,
              projects,
              senders: allSenders.flat(),
              slots: allSlots.flat(),
              templates: allTemplates.flat(),
              emails: allEmails.flat(),
              contacts,
              inboundEmails,
              activeProjectId: projects[0]?.id ?? "",
              _adapter: adapter,
            });
          } catch (err) {
            console.error("hydrateFromSupabase failed:", err);
            set({ _adapter: adapter });
          } finally {
            // Mark hydration complete unconditionally so the auth gate stops
            // showing "Loading your workspace…". A failed hydration is
            // recoverable — the user just sees empty state and the polling
            // loop will retry.
            set({ supabaseHydrated: true });
          }
        },

        // Local-dev gets the seeded DEV user id; Supabase-configured mode
        // starts blank and only populates currentUserId once the real auth
        // listener resolves a session. Using DEV_USER_ID as a fallback
        // against a real backend triggered cross-tenant probes (e.g. a GET
        // /workspace_members?user_id=eq.u_dev_local 400 from PostgREST).
        currentUserId: isLocalDev ? DEV_USER_ID : "",
        ...initial,

        activeWorkspaceId: initial.workspaces[0]?.id ?? "",
        setActiveWorkspace: (id) => {
          const firstProj = get().projects.find((p) => p.workspaceId === id);
          set({ activeWorkspaceId: id, activeProjectId: firstProj?.id ?? "" });
        },

        activeProjectId: initial.projects[0]?.id ?? "",
        setActiveProject: (id) => set({ activeProjectId: id }),

        sidebarCollapsed: false,
        toggleSidebar: () =>
          set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

        activeWorkspace: () =>
          get().workspaces.find((w) => w.id === get().activeWorkspaceId),
        currentMember: () => {
          const ws = get().activeWorkspaceId;
          const uid = get().currentUserId;
          return get().members.find(
            (m) => m.workspaceId === ws && m.userId === uid
          );
        },
        getProject: (id) => get().projects.find((p) => p.id === id),
        getSender: (id) => get().senders.find((s) => s.id === id),
        getDomain: (id) => get().domains.find((d) => d.id === id),
        senderWithDomain: (id) => {
          const s = get().senders.find((x) => x.id === id);
          if (!s) return undefined;
          return joinSender(s, get().domains.find((d) => d.id === s.resendDomainId));
        },
        sendersForProject: (projectId) => {
          const sList = get().senders.filter((s) => s.projectId === projectId);
          const dMap = new Map(get().domains.map((d) => [d.id, d]));
          return sList.map((s) => joinSender(s, dMap.get(s.resendDomainId)));
        },
        projectsForActiveWorkspace: () =>
          get().projects.filter((p) => p.workspaceId === get().activeWorkspaceId),
        domainsForActiveWorkspace: () =>
          get().domains.filter((d) => d.workspaceId === get().activeWorkspaceId),
        templatesForProject: (id) =>
          get().templates.filter((t) => t.projectId === id),
        inboundEmailsForWorkspace: () =>
          get().inboundEmails.filter((e) => e.workspaceId === get().activeWorkspaceId),
        unreadInboundCount: () =>
          get().inboundEmails.filter((e) => e.workspaceId === get().activeWorkspaceId && !e.read).length,

        nextQueueSlotAt: (projectId) => {
          // All slot math is UTC so the answer is identical to what the
          // drain-queue cron computes on the Supabase server. See the
          // pureNextQueueSlotAt sibling in db.supabase.ts for the spec.
          const slots = get().slots.filter((s) => s.projectId === projectId);
          if (slots.length === 0) return now() + 1000 * 60 * 60;

          const project = get().projects.find((p) => p.id === projectId);
          const workspace = get().workspaces.find(
            (w) => w.id === project?.workspaceId
          );
          const qhStart = workspace?.quietHoursStart;
          const qhEnd = workspace?.quietHoursEnd;

          const queued = get()
            .emails.filter(
              (e) => e.projectId === projectId && e.status === "queued"
            )
            .sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0));
          let start =
            queued.length > 0
              ? (queued[queued.length - 1].scheduledAt ?? now()) + 1000 * 60
              : now();
          const startDate = new Date(start);

          function skipQuietHours(candMs: number): number {
            if (qhStart === undefined || qhEnd === undefined) return candMs;
            const cd = new Date(candMs);
            const h = cd.getUTCHours();
            const m = cd.getUTCMinutes();
            const candMinutes = h * 60 + m;
            if (qhStart <= qhEnd) {
              if (candMinutes >= qhStart * 60 && candMinutes < qhEnd * 60) {
                cd.setUTCHours(qhEnd, 0, 0, 0);
                if (cd.getTime() > start) {
                  start = cd.getTime();
                }
                return cd.getTime();
              }
            } else {
              if (candMinutes >= qhStart * 60 || candMinutes < qhEnd * 60) {
                cd.setUTCHours(qhEnd, 0, 0, 0);
                cd.setUTCDate(cd.getUTCDate() + 1);
                if (cd.getTime() > start) {
                  start = cd.getTime();
                }
                return cd.getTime();
              }
            }
            return candMs;
          }

          for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
            const d = new Date(startDate);
            d.setUTCDate(d.getUTCDate() + dayOffset);
            const dow = d.getUTCDay();
            const daySlots = slots
              .filter((s) => s.dayOfWeek === dow)
              .sort(
                (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
              );
            for (const slot of daySlots) {
              const cand = new Date(d);
              cand.setUTCHours(slot.hour, slot.minute, 0, 0);
              if (cand.getTime() > start) {
                return skipQuietHours(cand.getTime());
              }
            }
          }
          return skipQuietHours(start + 1000 * 60 * 60 * 24);
        },

        queuedCount: (projectId) =>
          get().emails.filter(
            (e) => e.projectId === projectId && e.status === "queued"
          ).length,

        createBatch: (input) => {
          // batch_id is a uuid in the schema — use a real UUID so the same id
          // is valid against both local store and Supabase.
          const batchId = crypto.randomUUID();
          const t = now();
          const ws = get().activeWorkspaceId;
          const uidSelf = get().currentUserId;
          const adapter = get()._adapter;

          const ids: string[] = input.recipients.map(() => crypto.randomUUID());
          const created: Email[] = input.recipients.map((r, i) => {
            const base: Email = {
              id: ids[i],
              batchId,
              workspaceId: ws,
              projectId: input.projectId,
              senderId: input.senderId,
              recipient: r.email,
              recipientName: r.name,
              subject: input.subject,
              body: input.body,
              attachments: input.attachments,
              status: "draft",
              retryCount: 0,
              createdBy: uidSelf,
              createdAt: t,
              updatedAt: t,
            };
            if (input.mode === "now") {
              base.status = adapter ? "sending" : "sent";
              if (!adapter) base.sentAt = t;
            } else if (input.mode === "scheduled" && input.scheduledAt) {
              base.status = "scheduled";
              base.scheduledAt = input.scheduledAt;
            } else if (input.mode === "queued") {
              base.status = "queued";
              base.scheduledAt = get().nextQueueSlotAt(input.projectId);
            }
            return base;
          });
          set((s) => ({ emails: [...created, ...s.emails] }));

          if (adapter) {
            // Mark these ids as in-flight so a refreshEmails poll tick
            // doesn't erase them before the server has acknowledged the
            // insert. Cleared in both success and failure branches below.
            set((s) => ({ pendingEmailIds: [...s.pendingEmailIds, ...ids] }));
            adapter
              .createBatch({ ...input, ids, batchId })
              .then(() => {
                set((s) => ({
                  pendingEmailIds: s.pendingEmailIds.filter((id) => !ids.includes(id)),
                }));
              })
              .catch((err: Error) => {
                console.error("Failed to write batch to Supabase:", err);
                set((s) => ({
                  emails: s.emails.map((e) =>
                    ids.includes(e.id) ? { ...e, status: "failed" as const, failureReason: err.message } : e
                  ),
                  pendingEmailIds: s.pendingEmailIds.filter((id) => !ids.includes(id)),
                }));
              });
          }

          return ids;
        },

        updateEmail: (id, patch) => {
          set((s) => ({
            emails: s.emails.map((e) =>
              e.id === id ? { ...e, ...patch, updatedAt: now() } : e
            ),
          }));
          get()._adapter?.updateEmail(id, patch).catch(console.error);
        },

        deleteEmail: (id) => {
          set((s) => ({ emails: s.emails.filter((e) => e.id !== id) }));
          get()._adapter?.deleteEmail(id).catch(console.error);
        },

        retryEmail: (id) => {
          set((s) => ({
            emails: s.emails.map((e) =>
              e.id === id
                ? {
                    ...e,
                    status: "sending",
                    failureReason: undefined,
                    retryCount: e.retryCount + 1,
                    updatedAt: now(),
                  }
                : e
            ),
          }));
          get()._adapter?.retryEmail(id).catch(console.error);
        },

        cancelScheduled: (id) => {
          set((s) => ({
            emails: s.emails.map((e) =>
              e.id === id
                ? {
                    ...e,
                    status: "draft",
                    scheduledAt: undefined,
                    updatedAt: now(),
                  }
                : e
            ),
          }));
          get()._adapter?.cancelScheduled(id).catch(console.error);
        },

        refreshEmails: async (projectId) => {
          const adapter = get()._adapter;
          if (!adapter) return;
          const fresh = await adapter.listEmails(projectId);
          set((s) => {
            const pending = new Set(s.pendingEmailIds);
            const freshIds = new Set(fresh.map((e) => e.id));
            // Keep any local row for this project that's either
            //   (a) still in-flight from a createBatch optimistic insert, or
            //   (b) the server already returned the same row (it'll be
            //       replaced by the server copy below).
            const localKept = s.emails.filter((e) => {
              if (e.projectId !== projectId) return true;
              if (freshIds.has(e.id)) return false;          // server has a copy → drop the stale local
              if (pending.has(e.id)) return true;             // optimistic insert still pending → keep
              return false;                                    // server doesn't know about it and it's not pending → drop
            });
            return { emails: [...fresh, ...localKept] };
          });
        },

        markResendConnected: () => {
          const wsId = get().activeWorkspaceId;
          set((s) => ({
            workspaces: s.workspaces.map((w) =>
              w.id === wsId ? { ...w, resendConnected: true } : w
            ),
          }));
        },

        createWorkspace: ({ name, slug, timezone = "UTC", role = "owner" }) => {
          const wsId = crypto.randomUUID();
          const ws: Workspace = {
            id: wsId,
            name,
            slug,
            timezone,
            resendConnected: false,
          };
          const member: WorkspaceMember = {
            id: crypto.randomUUID(),
            workspaceId: wsId,
            userId: get().currentUserId,
            role,
            email: get().session?.email,
            displayName: get().session?.displayName,
          };
          set((s) => ({
            workspaces: [...s.workspaces, ws],
            members: [...s.members, member],
            activeWorkspaceId: wsId,
          }));
          get()._adapter?.createWorkspace({ id: wsId, name, slug, timezone, userId: get().currentUserId }).catch(console.error);
          return wsId;
        },

        updateWorkspace: (id, patch) => {
          set((s) => ({
            workspaces: s.workspaces.map((w) =>
              w.id === id ? { ...w, ...patch } : w
            ),
          }));
          get()._adapter?.updateWorkspace(id, patch).catch(console.error);
        },

        createProject: ({ name, color, timezone }) => {
          const ws = get().activeWorkspaceId;
          const id = crypto.randomUUID();
          const project = { id, workspaceId: ws, name, color: color ?? "#3b82f6", timezone: timezone ?? "UTC", queuePaused: false };
          set((s) => ({ projects: [...s.projects, project] }));
          get()._adapter?.createProject({ workspaceId: ws, name, color, timezone }).catch(console.error);
          return id;
        },

        updateProject: (id, patch) => {
          set((s) => ({
            projects: s.projects.map((p) =>
              p.id === id ? { ...p, ...patch } : p
            ),
          }));
          get()._adapter?.updateProject(id, patch).catch(console.error);
        },

        deleteProject: (id) => {
          // Mirror the server-side FK cascade locally so the optimistic UI
          // doesn't leave orphan senders/slots/templates/emails behind for
          // the few hundred ms before the adapter's delete returns.
          set((s) => {
            const removedEmailIds = new Set(
              s.emails.filter((e) => e.projectId === id).map((e) => e.id)
            );
            return {
              projects: s.projects.filter((p) => p.id !== id),
              senders: s.senders.filter((x) => x.projectId !== id),
              slots: s.slots.filter((x) => x.projectId !== id),
              templates: s.templates.filter((x) => x.projectId !== id),
              emails: s.emails.filter((e) => e.projectId !== id),
              // If the deleted project was active, fall back to another in
              // the same workspace; otherwise blank.
              activeProjectId:
                s.activeProjectId === id
                  ? s.projects.find(
                      (p) => p.id !== id && p.workspaceId === s.activeWorkspaceId
                    )?.id ?? ""
                  : s.activeProjectId,
              // Drop any in-flight optimistic email ids that belonged to
              // the deleted project — refreshEmails would never reconcile.
              pendingEmailIds: s.pendingEmailIds.filter(
                (pid) => !removedEmailIds.has(pid)
              ),
            };
          });
          get()._adapter?.deleteProject(id).catch(console.error);
        },

        createSender: ({ projectId, resendDomainId, fromName, fromLocalPart, replyTo, signature }) => {
          const id = crypto.randomUUID();
          const sender = { id, projectId, resendDomainId, fromName, fromLocalPart, replyTo, signature };
          set((s) => ({ senders: [...s.senders, sender] }));
          get()._adapter?.createSender({ id, projectId, resendDomainId, fromName, fromLocalPart, replyTo, signature }).catch(console.error);
          return id;
        },

        deleteSender: (id) => {
          set((s) => ({ senders: s.senders.filter((s) => s.id !== id) }));
          get()._adapter?.deleteSender(id).catch(console.error);
        },

        upsertSlot: (slot) => {
          const existing = slot.id && get().slots.find((s) => s.id === slot.id);
          if (existing) {
            set((s) => ({
              slots: s.slots.map((x) =>
                x.id === slot.id ? { ...x, ...slot } : x
              ),
            }));
            get()._adapter
              ?.upsertSlot({ ...slot, id: slot.id })
              .catch(console.error);
          } else {
            const newSlot: PostingSlot = {
              id: slot.id ?? crypto.randomUUID(),
              projectId: slot.projectId,
              dayOfWeek: slot.dayOfWeek,
              hour: slot.hour,
              minute: slot.minute,
            };
            set((s) => ({ slots: [...s.slots, newSlot] }));
            get()._adapter
              ?.upsertSlot({
                id: newSlot.id,
                projectId: newSlot.projectId,
                dayOfWeek: newSlot.dayOfWeek,
                hour: newSlot.hour,
                minute: newSlot.minute,
              })
              .catch(console.error);
          }
        },

        deleteSlot: (id) => {
          set((s) => ({ slots: s.slots.filter((x) => x.id !== id) }));
          get()._adapter?.deleteSlot(id).catch(console.error);
        },

        createTemplate: (input) => {
          const t: Template = { id: crypto.randomUUID(), ...input };
          set((s) => ({ templates: [...s.templates, t] }));
          get()._adapter
            ?.createTemplate({
              id: t.id,
              projectId: t.projectId,
              name: t.name,
              subject: t.subject,
              body: t.body,
            })
            .catch(console.error);
          return t;
        },

        updateTemplate: (id, patch) => {
          set((s) => ({
            templates: s.templates.map((t) =>
              t.id === id ? { ...t, ...patch } : t
            ),
          }));
          get()._adapter?.updateTemplate(id, patch).catch(console.error);
        },

        deleteTemplate: (id) => {
          set((s) => ({ templates: s.templates.filter((t) => t.id !== id) }));
          get()._adapter?.deleteTemplate(id).catch(console.error);
        },

        addContact: (input) => {
          const c: Contact = {
            id: crypto.randomUUID(),
            createdAt: now(),
            ...input,
            workspaceId: get().activeWorkspaceId,
          };
          set((s) => ({ contacts: [...s.contacts, c] }));
          get()._adapter
            ?.createContact({
              id: c.id,
              workspaceId: c.workspaceId,
              email: c.email,
              firstName: c.firstName,
              lastName: c.lastName,
              company: c.company,
              tags: c.tags,
              attrs: c.attrs,
            })
            .catch(console.error);
          return c;
        },

        updateContact: (id, patch) => {
          set((s) => ({
            contacts: s.contacts.map((c) =>
              c.id === id ? { ...c, ...patch } : c
            ),
          }));
          get()._adapter?.updateContact(id, patch).catch(console.error);
        },

        deleteContact: (id) => {
          set((s) => ({ contacts: s.contacts.filter((c) => c.id !== id) }));
          get()._adapter?.deleteContact(id).catch(console.error);
        },

        inviteMember: async ({ email, role }) => {
          const adapter = get()._adapter;
          const workspaceId = get().activeWorkspaceId;
          if (!adapter) {
            // Local-dev path: simulate a pending invite row so the team UI
            // still works without a backend.
            const invite: WorkspaceInvite = {
              id: crypto.randomUUID(),
              workspaceId,
              email,
              role,
              invitedBy: get().currentUserId,
              expiresAt: now() + 14 * 24 * 3600 * 1000,
              createdAt: now(),
            };
            set((s) => ({ invites: [invite, ...s.invites] }));
            return invite;
          }
          const invite = await adapter.inviteMember({ workspaceId, email, role });
          // Replace any existing pending invite for the same email (the edge
          // function refreshes the row in place) so the list stays clean.
          set((s) => ({
            invites: [
              invite,
              ...s.invites.filter(
                (i) => !(i.workspaceId === workspaceId && i.email.toLowerCase() === email.toLowerCase()),
              ),
            ],
          }));
          return invite;
        },

        revokeInvite: async (inviteId) => {
          const adapter = get()._adapter;
          // Optimistic remove — restore on error.
          const prev = get().invites;
          set({ invites: prev.filter((i) => i.id !== inviteId) });
          if (!adapter) return;
          try {
            await adapter.revokeInvite(inviteId);
          } catch (err) {
            set({ invites: prev });
            throw err;
          }
        },

        redeemInvite: async (token) => {
          const adapter = get()._adapter;
          if (!adapter) {
            // No backend wired — there's nothing to redeem against. Return
            // the active workspace so the UI doesn't trap on a dev session.
            return { workspaceId: get().activeWorkspaceId, role: "member" };
          }
          const result = await adapter.redeemInvite(token);
          // Re-hydrate so the new membership shows up everywhere.
          await get().hydrateFromSupabase(adapter);
          set({ activeWorkspaceId: result.workspaceId });
          return result;
        },

        updateMemberRole: (memberId, role) => {
          set((s) => ({
            members: s.members.map((m) =>
              m.id === memberId ? { ...m, role } : m
            ),
          }));
          get()._adapter?.updateMemberRole(memberId, role).catch(console.error);
        },

        removeMember: (memberId) => {
          set((s) => ({ members: s.members.filter((m) => m.id !== memberId) }));
          get()._adapter?.removeMember(memberId).catch(console.error);
        },

        addInboundEmail: (email) => {
          set((s) => ({ inboundEmails: [email, ...s.inboundEmails] }));
          get()._adapter?.createInboundEmail(email).catch(console.error);
        },

        markInboundRead: (id) => {
          set((s) => ({
            inboundEmails: s.inboundEmails.map((e) =>
              e.id === id ? { ...e, read: true } : e
            ),
          }));
          get()._adapter?.markInboundRead(id).catch(console.error);
        },

        getInboundAttachmentUrl: async (attachmentId) => {
          const adapter = get()._adapter;
          if (!adapter) return null;
          return adapter.inboundAttachmentUrl(attachmentId).catch(() => null);
        },
      };
    },
    {
      // bumped to v4: added inboundEmails slice
      name: "postr-store-v3",
      version: 4,
      storage: createJSONStorage(() =>
        typeof window === "undefined"
          ? {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            }
          : window.localStorage
      ),
      partialize: (state) => {
        // Session, currentUserId, hydration flag, adapter, and pending-IDs
        // queue must come from the live auth listener / runtime on each page
        // load — never from disk.
        const {
          _adapter,
          setAdapter,
          hydrateFromSupabase,
          refreshEmails,
          session,
          currentUserId,
          supabaseHydrated,
          pendingEmailIds,
          ...rest
        } = state as any;
        return rest;
      },
    }
  )
);

export function parseRecipients(input: string): { email: string; name?: string }[] {
  const tokens = input
    .split(/[,;\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const out: { email: string; name?: string }[] = [];
  const re = /^(?:"?([^"<>]+?)"?\s*<)?([^\s<>]+@[^\s<>]+\.[^\s<>]+)>?$/;
  for (const t of tokens) {
    const m = t.match(re);
    if (m) {
      const [, name, email] = m;
      out.push({ email: email.toLowerCase(), name: name?.trim() || undefined });
    }
  }
  return out;
}
