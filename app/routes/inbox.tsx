import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Mail,
  Reply,
  UserPlus,
  Paperclip,
  ChevronLeft,
} from "lucide-react";
import { Topbar } from "../components/Topbar";
import { useStore } from "../lib/store";
import type { InboundEmail } from "../lib/types";

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function meta() {
  return [{ title: "Inbox — Postr" }];
}

export default function Inbox() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("id");
  const inboundEmailsForWorkspace = useStore((s) => s.inboundEmailsForWorkspace);
  const markInboundRead = useStore((s) => s.markInboundRead);
  const getInboundAttachmentUrl = useStore((s) => s.getInboundAttachmentUrl);
  const contacts = useStore((s) => s.contacts);
  const addContact = useStore((s) => s.addContact);
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId);

  const emails = inboundEmailsForWorkspace();
  const selected = emails.find((e) => e.id === selectedId) ?? null;

  function select(email: InboundEmail) {
    if (!email.read) markInboundRead(email.id);
    setSearchParams({ id: email.id }, { replace: true });
  }

  function replyTo(email: InboundEmail) {
    const name = email.fromName;
    const recipient = name ? `${name} <${email.fromEmail}>` : email.fromEmail;
    const subject = email.subject.startsWith("Re:") ? email.subject : `Re: ${email.subject}`;
    navigate(`/app/compose?to=${encodeURIComponent(recipient)}&subject=${encodeURIComponent(subject)}`);
  }

  async function downloadAttachment(attachmentId: string, filename: string) {
    const url = await getInboundAttachmentUrl(attachmentId);
    if (!url) {
      alert("Could not generate a download link for this attachment.");
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function addAsContact(email: InboundEmail) {
    const existing = contacts.find((c) => c.email === email.fromEmail);
    if (existing) return;
    addContact({
      email: email.fromEmail,
      firstName: email.fromName?.split(" ")[0],
      lastName: email.fromName?.split(" ").slice(1).join(" ") || undefined,
      company: undefined,
      tags: [],
      attrs: {},
    });
  }

  const listContent = useMemo(() => {
    if (emails.length === 0) {
      return (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
              <Mail className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <p className="mt-3 text-[13px] font-medium text-neutral-900">No emails received</p>
            <p className="mt-1 text-[12px] text-neutral-500">
              Inbound emails will appear here once your domain is configured in Resend.
            </p>
          </div>
        </div>
      );
    }
    return (
      <div className="flex-1 overflow-y-auto">
        {emails.map((e) => (
          <button
            key={e.id}
            onClick={() => select(e)}
            className={`flex w-full items-start gap-3 border-b border-neutral-100 px-4 py-3 text-left transition-colors hover:bg-neutral-50 ${
              selectedId === e.id ? "bg-blue-50/40" : ""
            }`}
          >
            <div className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${e.read ? "bg-transparent" : "bg-blue-500"}`} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-[10px] font-semibold text-white">
                  {(e.fromName?.[0] ?? e.fromEmail[0]).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[13px] ${e.read ? "text-neutral-700" : "font-semibold text-neutral-900"}`}>
                    {e.fromName ?? e.fromEmail}
                  </div>
                  <div className={`truncate text-[12px] ${e.read ? "text-neutral-500" : "font-medium text-neutral-700"}`}>
                    {e.subject || "(no subject)"}
                  </div>
                </div>
              </div>
              <div className="mt-1 line-clamp-1 text-[12px] text-neutral-400">
                {e.bodyText ?? ""}
              </div>
              <div className="mt-1 text-[11px] text-neutral-400">
                {timeAgo(e.receivedAt)}
              </div>
            </div>
          </button>
        ))}
      </div>
    );
  }, [emails, selectedId]);

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Inbox", current: true },
        ]}
      />
      <div className="flex flex-1 overflow-hidden">
        <section className="flex w-80 shrink-0 flex-col border-r border-neutral-200 bg-white">
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-2.5">
            <span className="text-[13px] font-semibold text-neutral-900">Inbox</span>
            <span className="text-[11px] text-neutral-500">{emails.length}</span>
          </div>
          {listContent}
        </section>

        <section className="flex flex-1 flex-col bg-neutral-50/40">
          {!selected ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                  <Mail className="h-6 w-6" strokeWidth={1.5} />
                </div>
                <p className="mt-3 text-[13px] font-medium text-neutral-900">Select a message</p>
                <p className="mt-1 text-[12px] text-neutral-500">
                  Choose an email from the list to read it.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSearchParams({}, { replace: true })}
                    className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                  </button>
                  <div>
                    <h2 className="text-[14px] font-semibold text-neutral-900">
                      {selected.subject || "(no subject)"}
                    </h2>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => replyTo(selected)}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    <Reply className="h-3.5 w-3.5" strokeWidth={2} />
                    Reply
                  </button>
                  <button
                    onClick={() => addAsContact(selected)}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" strokeWidth={2} />
                    Add contact
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <div className="mb-4 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-[11px] font-semibold text-white">
                      {(selected.fromName?.[0] ?? selected.fromEmail[0]).toUpperCase()}
                    </span>
                    <div>
                      <div className="text-[13px] font-medium text-neutral-900">
                        {selected.fromName ?? selected.fromEmail}
                      </div>
                      <div className="text-[12px] text-neutral-500">{selected.fromEmail}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12px]">
                    <span className="text-neutral-400">To:</span>
                    <span className="text-neutral-700">{selected.toEmail}</span>
                    <span className="text-neutral-400">Date:</span>
                    <span className="text-neutral-700">
                      {new Date(selected.receivedAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-white p-4">
                  {selected.bodyHtml ? (
                    <div
                      className="prose prose-sm max-w-none text-[14px] leading-relaxed text-neutral-800"
                      dangerouslySetInnerHTML={{ __html: selected.bodyHtml }}
                    />
                  ) : selected.bodyText ? (
                    <div className="whitespace-pre-wrap text-[14px] leading-relaxed text-neutral-800">
                      {selected.bodyText}
                    </div>
                  ) : (
                    <p className="text-[13px] italic text-neutral-500">(no content)</p>
                  )}
                </div>

                {selected.attachments.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-500">Attachments</span>
                    {selected.attachments.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => downloadAttachment(a.id, a.name)}
                        className="flex w-full items-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-left hover:bg-neutral-50"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-neutral-400" strokeWidth={2} />
                        <span className="flex-1 truncate text-[12.5px] text-neutral-700">{a.name}</span>
                        <span className="text-[11px] text-neutral-500">
                          {(a.size / 1024).toFixed(0)} KB
                        </span>
                        <span className="text-[11px] font-medium text-blue-600">Download</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
