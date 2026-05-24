import {
  Search,
  Filter,
  ChevronDown,
  ChevronLeft,
  Plus,
  Send,
  Mail,
  Paperclip,
  Clock,
  CalendarDays,
  CircleAlert,
  RefreshCcw,
  Trash2,
  Pencil,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Topbar } from "../components/Topbar";
import { isSupabaseConfigured } from "../lib/supabase";
import { useStore } from "../lib/store";
import type { Email, EmailStatus } from "../lib/types";
import { toast } from "../lib/toast";

const statusStyles: Record<EmailStatus, string> = {
  sent: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60",
  delivered: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60",
  scheduled: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/60",
  queued: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/60",
  draft: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/60",
  sending: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/60",
  bounced: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/60",
  complained: "bg-fuchsia-50 text-fuchsia-700 ring-1 ring-fuchsia-200/60",
  failed: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/60",
};

const statusLabels: Record<EmailStatus, string> = {
  sent: "Sent",
  delivered: "Delivered",
  scheduled: "Scheduled",
  queued: "Queued",
  draft: "Draft",
  sending: "Sending",
  bounced: "Bounced",
  complained: "Complaint",
  failed: "Failed",
};

export function meta() {
  return [{ title: "Outbox — Postr" }];
}

export default function Outbox() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const status = params.get("status") as EmailStatus | "all" | null;
  const selectedId = params.get("id");
  const query = params.get("q") ?? "";

  const emails = useStore((s) => s.emails);
  const activeProjectId = useStore((s) => s.activeProjectId);
  const getSender = useStore((s) => s.getSender);
  const getProject = useStore((s) => s.getProject);
  const refreshEmails = useStore((s) => s.refreshEmails);

  useEffect(() => {
    if (!isSupabaseConfigured || !activeProjectId) return;
    refreshEmails(activeProjectId);
    const interval = setInterval(() => refreshEmails(activeProjectId), 10_000);
    return () => clearInterval(interval);
  }, [activeProjectId, refreshEmails]);

  const projectEmails = useMemo(
    () => emails.filter((e) => e.projectId === activeProjectId),
    [emails, activeProjectId]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: projectEmails.length };
    for (const e of projectEmails) c[e.status] = (c[e.status] ?? 0) + 1;
    return c;
  }, [projectEmails]);

  const filtered = useMemo(() => {
    let list = projectEmails;
    if (status && status !== "all") list = list.filter((e) => e.status === status);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(
        (e) =>
          e.subject.toLowerCase().includes(q) ||
          e.recipient.toLowerCase().includes(q) ||
          e.recipientName?.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [projectEmails, status, query]);

  const selected = selectedId ? emails.find((e) => e.id === selectedId) : undefined;

  function setStatus(s: string | null) {
    const next = new URLSearchParams(params);
    if (s && s !== "all") next.set("status", s);
    else next.delete("status");
    next.delete("id");
    setParams(next, { replace: true });
  }

  function selectEmail(id: string) {
    const next = new URLSearchParams(params);
    next.set("id", id);
    setParams(next, { replace: true });
  }
  function clearEmailSelection() {
    const next = new URLSearchParams(params);
    next.delete("id");
    setParams(next, { replace: true });
  }

  function setQuery(q: string) {
    const next = new URLSearchParams(params);
    if (q) next.set("q", q);
    else next.delete("q");
    setParams(next, { replace: true });
  }

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Outbox", current: true },
        ]}
      />

      <div className="flex flex-1 overflow-hidden">
        <section className={`flex w-full shrink-0 flex-col border-r border-neutral-200 bg-white lg:flex lg:w-[520px] ${selectedId ? "max-lg:hidden" : ""}`}>
          <header className="flex items-center justify-between px-4 lg:px-5 pt-5 pb-3">
            <h1 className="text-[15px] font-semibold">Outbox</h1>
            <Link
              to="/app/compose"
              className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
              New email
            </Link>
          </header>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 lg:px-5 pb-3 text-[13px]">
            <Tab label="All" count={counts.all ?? 0} active={!status || status === "all"} onClick={() => setStatus("all")} />
            <Tab label="Sent" count={counts.sent ?? 0} active={status === "sent"} onClick={() => setStatus("sent")} />
            <Tab label="Scheduled" count={counts.scheduled ?? 0} active={status === "scheduled"} onClick={() => setStatus("scheduled")} />
            <Tab label="Queued" count={counts.queued ?? 0} active={status === "queued"} onClick={() => setStatus("queued")} />
            <Tab label="Drafts" count={counts.draft ?? 0} active={status === "draft"} onClick={() => setStatus("draft")} />
            {(counts.failed ?? 0) > 0 && (
              <Tab label="Failed" count={counts.failed} active={status === "failed"} onClick={() => setStatus("failed")} tone="red" />
            )}
          </div>

          <div className="flex items-center gap-2 px-4 lg:px-5 pb-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" strokeWidth={2} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by recipient, subject, ID"
                className="h-8 w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-3 text-[12.5px] placeholder:text-neutral-400 focus:border-neutral-300 focus:outline-none"
              />
            </div>
            <button className="flex h-8 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-[12px] text-neutral-700 hover:bg-neutral-50">
              All
              <ChevronDown className="h-3 w-3" strokeWidth={2.25} />
            </button>
            <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50">
              <Filter className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-4">
            {filtered.length === 0 && <EmptyList onCompose={() => navigate("/app/compose")} />}
            {filtered.map((e) => (
              <EmailCard
                key={e.id}
                email={e}
                active={selected?.id === e.id}
                onClick={() => selectEmail(e.id)}
              />
            ))}
          </div>
        </section>

        <section className={`flex flex-1 ${!selectedId ? "max-lg:hidden" : ""}`}>
          <DetailPane email={selected} onBack={selectedId ? clearEmailSelection : undefined} />
        </section>
      </div>
    </>
  );
}

function Tab({
  label,
  count,
  active,
  onClick,
  tone,
}: {
  label: string;
  count: number;
  active?: boolean;
  onClick: () => void;
  tone?: "red";
}) {
  return (
    <button
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 border-b-2 pb-2 text-[13px] ${
        active
          ? "border-neutral-900 font-semibold text-neutral-900"
          : "border-transparent text-neutral-500 hover:text-neutral-800"
      }`}
    >
      {label}
      <span
        className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${
          active
            ? tone === "red"
              ? "bg-rose-100 text-rose-700"
              : "bg-blue-100 text-blue-700"
            : "bg-neutral-100 text-neutral-600"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function EmailCard({
  email,
  active,
  onClick,
}: {
  email: Email;
  active?: boolean;
  onClick: () => void;
}) {
  const senderWithDomain = useStore((s) => s.senderWithDomain);
  const sender = useMemo(() => senderWithDomain(email.senderId), [senderWithDomain, email.senderId]);

  return (
    <button
      onClick={onClick}
      className={`block w-full rounded-xl border p-3 text-left transition ${
        active
          ? "border-neutral-300 bg-neutral-50/70 shadow-[0_1px_0_rgba(0,0,0,0.02)]"
          : "border-neutral-200 bg-white hover:border-neutral-300"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11.5px] font-medium text-neutral-700">
            {email.id.slice(0, 6).toUpperCase()}
          </span>
          <span className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${statusStyles[email.status]}`}>
            {statusLabels[email.status]}
          </span>
        </div>
        <span className="text-[11px] text-neutral-500">
          {sender?.fromEmail.split("@")[1]}
        </span>
      </div>

      <div className="mt-2 flex items-start gap-2">
        <Send className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-500" strokeWidth={2} fill="currentColor" />
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="truncate text-[13px] font-semibold text-neutral-900">
            {email.recipientName || email.recipient}
          </span>
          {email.recipientName && (
            <span className="truncate text-[11.5px] text-neutral-500">{email.recipient}</span>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex items-start gap-2">
        <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" strokeWidth={1.75} />
        <div className="min-w-0 text-[12.5px] font-medium text-neutral-800">
          {email.subject || <span className="italic text-neutral-400">(no subject)</span>}
        </div>
      </div>

      <p className="mt-1 line-clamp-1 pl-5 text-[11.5px] text-neutral-500">
        {email.body.split("\n")[0] || <span className="italic">(empty)</span>}
      </p>

      <div className="mt-2.5 flex items-center gap-3 pl-5 text-[11px] text-neutral-500">
        <span>{relTime(email)}</span>
        {email.attachments.length > 0 && (
          <>
            <span className="text-neutral-300">·</span>
            <span className="flex items-center gap-1">
              <Paperclip className="h-3 w-3" strokeWidth={2} />
              {email.attachments.length}
            </span>
          </>
        )}
      </div>
    </button>
  );
}

function relTime(e: Email) {
  if (e.status === "sent" && e.sentAt) return `Sent ${fmtAgo(e.sentAt)}`;
  if ((e.status === "scheduled" || e.status === "queued") && e.scheduledAt)
    return `${e.status === "queued" ? "Queued for" : "Sends"} ${fmtFuture(e.scheduledAt)}`;
  if (e.status === "draft") return `Saved ${fmtAgo(e.updatedAt)}`;
  if (e.status === "failed") return `Failed · ${e.failureReason ?? "unknown"}`;
  return fmtAgo(e.updatedAt);
}

function fmtAgo(t: number) {
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(t).toLocaleDateString();
}

function fmtFuture(t: number) {
  const d = new Date(t);
  const sameDay = new Date().toDateString() === d.toDateString();
  const opts: Intl.DateTimeFormatOptions = sameDay
    ? { hour: "numeric", minute: "2-digit" }
    : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  return d.toLocaleString(undefined, opts);
}

function EmptyList({ onCompose }: { onCompose: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
        <Mail className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <p className="mt-3 text-[13px] font-medium text-neutral-900">Nothing here yet</p>
      <p className="mt-1 text-[12px] text-neutral-500">No emails match this filter.</p>
      <button
        onClick={onCompose}
        className="mt-3 flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
        New email
      </button>
    </div>
  );
}

function DetailPane({ email, onBack }: { email?: Email; onBack?: () => void }) {
  const navigate = useNavigate();
  const senderWithDomain = useStore((s) => s.senderWithDomain);
  const getProject = useStore((s) => s.getProject);
  const deleteEmail = useStore((s) => s.deleteEmail);
  const retryEmail = useStore((s) => s.retryEmail);
  const cancelScheduled = useStore((s) => s.cancelScheduled);

  if (!email) {
    return (
      <section className="flex flex-1 items-center justify-center bg-neutral-50/40">
        <div className="text-center text-[13px] text-neutral-500">
          Select an email to view details
        </div>
      </section>
    );
  }

  const sender = senderWithDomain(email.senderId);
  const project = getProject(email.projectId);
  const editable = email.status === "draft" || email.status === "scheduled" || email.status === "queued";

  return (
    <section className="flex flex-1 flex-col overflow-hidden bg-neutral-50/40">
      <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-3 lg:px-6 py-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="mr-1 rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 lg:hidden"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${statusStyles[email.status]}`}>
            {statusLabels[email.status]}
          </span>
          <span className="font-mono text-[11px] text-neutral-500">
            {email.id.slice(0, 6).toUpperCase()}
          </span>
          {project && (
            <span className="flex items-center gap-1.5 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: project.color }} />
              {project.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {editable && (
            <button
              onClick={() => navigate(`/app/compose/${email.id}`)}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
              Edit
            </button>
          )}
          {email.status === "scheduled" && (
            <button
              onClick={() => { cancelScheduled(email.id); toast.success({ title: "Send cancelled" }); }}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
              Cancel send
            </button>
          )}
          {email.status === "failed" && (
            <button
              onClick={() => { retryEmail(email.id); toast.success({ title: "Retrying...", description: email.recipient }); }}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <RefreshCcw className="h-3.5 w-3.5" strokeWidth={2} />
              Retry
            </button>
          )}
          <button
            onClick={() => { deleteEmail(email.id); toast.success({ title: "Email deleted" }); }}
            className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
            Delete
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10">
        <div className="mx-auto w-full max-w-[1100px] rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <div className="space-y-3 border-b border-neutral-100 px-4 sm:px-6 py-5">
            <h2 className="text-[18px] font-semibold tracking-tight text-neutral-900">
              {email.subject || <span className="italic text-neutral-400">(no subject)</span>}
            </h2>
            <div className="grid gap-1.5 text-[12.5px]">
              <Row label="From" value={sender ? `${sender.fromName} <${sender.fromEmail}>` : "—"} />
              <Row label="To" value={email.recipientName ? `${email.recipientName} <${email.recipient}>` : email.recipient} />
              {sender?.replyTo && <Row label="Reply-to" value={sender.replyTo} />}
              <Row label="When" value={relTime(email)} />
            </div>
          </div>

          <div className="whitespace-pre-wrap px-6 py-6 text-[13.5px] leading-relaxed text-neutral-800">
            {email.body || <span className="italic text-neutral-400">(empty body)</span>}
          </div>

          {email.attachments.length > 0 && (
            <div className="space-y-2 border-t border-neutral-100 px-6 py-4">
              {email.attachments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-3 py-2"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-rose-50 text-rose-600">
                    <Paperclip className="h-3.5 w-3.5" strokeWidth={2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12.5px] font-medium text-neutral-800">{a.name}</div>
                    <div className="text-[11px] text-neutral-500">{(a.size / 1024).toFixed(0)} KB</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {email.status === "failed" && email.failureReason && (
            <div className="flex items-start gap-2 border-t border-rose-100 bg-rose-50/60 px-6 py-3 text-[12px] text-rose-700">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5" strokeWidth={2} />
              <div>
                <div className="font-medium">Delivery failed</div>
                <div className="text-rose-600/80">{email.failureReason}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-16 shrink-0 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
        {label}
      </span>
      <span className="text-neutral-800">{value}</span>
    </div>
  );
}
