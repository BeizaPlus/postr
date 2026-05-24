import {
  Send,
  Calendar,
  ChevronDown,
  Paperclip,
  Image as ImageIcon,
  Bold,
  Italic,
  Underline,
  Link2,
  List,
  AlignLeft,
  BookOpen,
  Star,
  MoreHorizontal,
  Clock,
  FileText,
  X,
  AlertTriangle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { parseRecipients, useStore } from "../lib/store";
import type { Attachment, Email, SendMode } from "../lib/types";
import { Select } from "./Select";
import { toast } from "../lib/toast";

type Mode = "create" | "edit";

export function Composer({ mode, existing }: { mode: Mode; existing?: Email }) {
  const navigate = useNavigate();
  const projects = useStore((s) => s.projects);
  const activeProjectId = useStore((s) => s.activeProjectId);
  const sendersForProject = useStore((s) => s.sendersForProject);
  const templatesForProject = useStore((s) => s.templatesForProject);
  const createBatch = useStore((s) => s.createBatch);
  const updateEmail = useStore((s) => s.updateEmail);
  const deleteEmail = useStore((s) => s.deleteEmail);
  const nextQueueSlotAt = useStore((s) => s.nextQueueSlotAt);
  const contacts = useStore((s) => s.contacts);
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId);

  const [projectId, setProjectId] = useState(existing?.projectId ?? activeProjectId);
  const senders = sendersForProject(projectId);
  const [senderId, setSenderId] = useState(existing?.senderId ?? senders[0]?.id ?? "");
  useEffect(() => {
    if (!senders.find((s) => s.id === senderId)) setSenderId(senders[0]?.id ?? "");
  }, [projectId]);

  const [recipientsText, setRecipientsText] = useState(
    existing
      ? existing.recipientName
        ? `${existing.recipientName} <${existing.recipient}>`
        : existing.recipient
      : ""
  );
  const [subject, setSubject] = useState(existing?.subject ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [attachments, setAttachments] = useState<Attachment[]>(existing?.attachments ?? []);
  const [scheduleAt, setScheduleAt] = useState<string>(
    existing?.scheduledAt ? toLocalInput(existing.scheduledAt) : defaultScheduleInput()
  );
  const [showSchedule, setShowSchedule] = useState(false);
  const [showQueueMenu, setShowQueueMenu] = useState(false);

  const activeWorkspace = useStore((s) => s.activeWorkspace);
  const workspace = activeWorkspace();

  const recipients = useMemo(() => parseRecipients(recipientsText), [recipientsText]);
  const templates = templatesForProject(projectId);
  const nextSlot = nextQueueSlotAt(projectId);

  const wsContacts = useMemo(
    () => contacts.filter((c) => c.workspaceId === activeWorkspaceId),
    [contacts, activeWorkspaceId]
  );

  const [autocompleteQuery, setAutocompleteQuery] = useState("");
  const autoCompleteRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    if (!autocompleteQuery || autocompleteQuery.length < 2) return [];
    const q = autocompleteQuery.toLowerCase();
    return wsContacts.filter(
      (c) =>
        c.email.toLowerCase().includes(q) ||
        c.firstName?.toLowerCase().includes(q) ||
        c.lastName?.toLowerCase().includes(q) ||
        c.company?.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [wsContacts, autocompleteQuery]);

  const [showTokenPreview, setShowTokenPreview] = useState(false);
  const [showContactPicker, setShowContactPicker] = useState(false);

  useEffect(() => {
    if (bodyRef.current && existing?.body) {
      bodyRef.current.innerHTML = existing.body;
    }
  }, []);

  const firstRecipient = recipients[0];
  const firstContact = useMemo(
    () => firstRecipient
      ? wsContacts.find((c) => c.email === firstRecipient.email)
      : undefined,
    [wsContacts, firstRecipient]
  );

  const bodyText = useMemo(() => {
    if (!body) return "";
    const div = document.createElement("div");
    div.innerHTML = body;
    return div.textContent ?? div.innerText ?? "";
  }, [body]);

  const missingTokens = useMemo(() => {
    const all = `${subject} ${bodyText}`;
    const tokens = [...all.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
    const unique = [...new Set(tokens)];
    if (!firstContact) return unique;
    return unique.filter((key) => {
      const val =
        key === "first_name" ? firstContact.firstName :
        key === "last_name" ? firstContact.lastName :
        key === "company" ? firstContact.company :
        key === "email" ? firstContact.email :
        firstContact.attrs[key];
      return !val;
    });
  }, [subject, body, firstContact]);

  function resolveTokens(text: string, contact: typeof firstContact): string {
    if (!contact) return text;
    return text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (key === "first_name") return contact.firstName ?? "";
      if (key === "last_name") return contact.lastName ?? "";
      if (key === "company") return contact.company ?? "";
      if (key === "email") return contact.email;
      return contact.attrs[key] ?? "";
    });
  }

  const handleRecipientsChange = useCallback((value: string) => {
    setRecipientsText(value);
    const lastLine = value.split("\n").pop() ?? "";
    const lastToken = lastLine.split(/[,;]+/).pop()?.trim() ?? "";
    setAutocompleteQuery(lastToken.replace(/[<>]/g, ""));
  }, []);

  function insertContact(email: string, name?: string) {
    const lines = recipientsText.split("\n");
    const lastLine = lines.pop() ?? "";
    const parts = lastLine.split(/[,;]+/);
    parts[parts.length - 1] = name ? `${name} <${email}>` : email;
    lines.push(parts.join(", "));
    setRecipientsText(lines.join("\n"));
    setAutocompleteQuery("");
  }

  function isInQuietHours(ts: number): boolean {
    if (workspace?.quietHoursStart === undefined || workspace?.quietHoursEnd === undefined) return false;
    const d = new Date(ts);
    const mins = d.getHours() * 60 + d.getMinutes();
    const start = workspace.quietHoursStart * 60;
    const end = workspace.quietHoursEnd * 60;
    return start <= end ? mins >= start && mins < end : mins >= start || mins < end;
  }

  const quietWarning = (() => {
    if (workspace?.quietHoursStart === undefined || workspace?.quietHoursEnd === undefined) return null;
    const scheduledMs = new Date(scheduleAt).getTime();
    if (isInQuietHours(scheduledMs) || isInQuietHours(nextSlot) || isInQuietHours(Date.now())) {
      return `Quiet hours (${workspace.quietHoursStart.toString().padStart(2, "0")}:00\u2013${workspace.quietHoursEnd.toString().padStart(2, "0")}:00) are active. Sends inside this window may be delayed.`;
    }
    return null;
  })();

  const autosaveRef = useRef<number | null>(null);
  useEffect(() => {
    if (mode !== "edit" || !existing) return;
    if (existing.status !== "draft") return;
    if (autosaveRef.current) window.clearTimeout(autosaveRef.current);
    autosaveRef.current = window.setTimeout(() => {
      const htmlBody = bodyRef.current?.innerHTML ?? body;
      updateEmail(existing.id, {
        projectId,
        senderId,
        recipient: recipients[0]?.email ?? existing.recipient,
        recipientName: recipients[0]?.name,
        subject,
        body: htmlBody,
        attachments,
      });
    }, 600);
    return () => {
      if (autosaveRef.current) window.clearTimeout(autosaveRef.current);
    };
  }, [projectId, senderId, recipientsText, subject, body, attachments]);

  function commit(mode: SendMode) {
    if (!senderId) return alert("Pick a sender first.");
    if (mode !== "draft" && recipients.length === 0) return alert("Add at least one recipient.");
    if (mode !== "draft" && !subject.trim())
      if (!confirm("Send with no subject?")) return;

    // Block sends from an unverified domain — the edge function will reject
    // them with 412 and mark the row failed, so catch it client-side first.
    if (mode !== "draft") {
      const chosen = senders.find((s) => s.id === senderId);
      if (chosen && chosen.domainStatus !== "verified") {
        return alert(
          `Sender domain is "${chosen.domainStatus}". Verify it in Resend before sending.`
        );
      }
    }

    if (existing && existing.status === "draft") deleteEmail(existing.id);

    const scheduledAt =
      mode === "scheduled" ? new Date(scheduleAt).getTime() : undefined;

    const ids = createBatch({
      projectId,
      senderId,
      recipients: recipients.length > 0 ? recipients : [{ email: "draft@unknown" }],
      subject,
      body,
      attachments,
      mode,
      scheduledAt,
    });

    if (mode === "draft" && ids.length > 0) {
      navigate(`/app/compose/${ids[0]}`, { replace: true });
      toast.success({ title: "Draft saved" });
    } else {
      navigate(`/app/outbox?status=${mode === "now" ? "sent" : mode}`);
      const labels = { now: "Sending...", scheduled: "Scheduled", queued: "Queued" } as const;
      toast.success({ title: labels[mode as keyof typeof labels] ?? "Sent" });
    }
  }

  function applyTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setSubject(t.subject);
    setBody(t.body);
    if (bodyRef.current) {
      bodyRef.current.innerHTML = t.body;
    }
  }

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    console.log("Files selected:", files.length, files.map((f) => f.name));
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        setAttachments((prev) => {
          const next = [
            ...prev,
            {
              id: Math.random().toString(36).slice(2, 11),
              name: file.name,
              size: file.size,
              content: base64.split(",")[1],
              type: file.type,
            },
          ];
          console.log("Attachments updated:", next.length);
          return next;
        });
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  }

  function exec(command: string, value?: string) {
    document.execCommand(command, false, value);
    bodyRef.current?.focus();
  }

  function insertLink() {
    const url = prompt("Enter a URL:");
    if (url) exec("createLink", url);
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
      <div className="mx-auto w-full max-w-[1100px] rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <Star className="h-3.5 w-3.5 text-amber-500" fill="currentColor" strokeWidth={1.5} />
            {mode === "create" ? "New message" : "Edit message"}
          </div>
          <div className="flex items-center gap-2">
            {templates.length > 0 && (
              <Select
                onChange={(e) => e.target.value && applyTemplate(e.target.value)}
                defaultValue=""
                className="text-[11.5px]"
              >
                <option value="">Insert template…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            )}
            <button className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
              <MoreHorizontal className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        <Field label="Project">
          <div className="flex items-center gap-2">
            <Select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
        </Field>

        <Field label="From">
          {senders.length === 0 ? (
            <span className="text-[12.5px] text-rose-600">
              No verified senders for this project. Add one in Projects.
            </span>
          ) : (
            <Select
              value={senderId}
              onChange={(e) => setSenderId(e.target.value)}
              className="w-full"
            >
              {senders.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fromName} · {s.fromEmail}
                  {s.domainStatus !== "verified" ? "  (unverified)" : ""}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="To">
          <div className="relative">
            <div className="flex flex-wrap items-center gap-1.5">
              {recipients.map((r, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 rounded-md bg-neutral-100 px-2 py-0.5 text-[12px] text-neutral-700"
                >
                  <span className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-amber-300 to-rose-400" />
                  {r.name ? `${r.name} <${r.email}>` : r.email}
                </span>
              ))}
            </div>
            <div className="relative mt-1.5">
              <textarea
                value={recipientsText}
                onChange={(e) => handleRecipientsChange(e.target.value)}
                placeholder="addr@one.com, Jane <jane@two.com>, paste many — one per line"
                rows={recipientsText.split("\n").length > 1 ? 3 : 1}
                className="w-full resize-none bg-transparent text-[13px] placeholder:text-neutral-400 focus:outline-none"
              />
              {suggestions.length > 0 && (
                <div
                  ref={autoCompleteRef}
                  className="absolute left-0 top-full z-10 mt-1 w-80 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
                >
                  {suggestions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => insertContact(c.email, c.firstName)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-neutral-100"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-[9px] font-semibold text-white">
                        {(c.firstName?.[0] ?? c.email[0]).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-neutral-900">
                          {c.firstName ? `${c.firstName} ${c.lastName ?? ""}`.trim() : c.email}
                        </div>
                        <div className="truncate text-neutral-500">
                          {c.email}{c.company ? ` · ${c.company}` : ""}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {recipients.length > 1 && (
              <div className="mt-1 text-[11px] text-neutral-500">
                Will send as {recipients.length} separate emails (one per recipient).
              </div>
            )}
            <div className="mt-1.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowContactPicker(!showContactPicker)}
                className="text-[11px] font-medium text-neutral-500 hover:text-neutral-900"
              >
                {showContactPicker ? "Hide" : "Pick from contacts"}
              </button>
              {missingTokens.length > 0 && firstRecipient && (
                <span className="flex items-center gap-1 text-[11px] text-amber-600">
                  <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                  {missingTokens.length} unresolved token{missingTokens.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {showContactPicker && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1">
                {wsContacts.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[12px] text-neutral-500">
                    No contacts yet.
                  </div>
                ) : (
                  wsContacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        const name = c.firstName
                          ? `${c.firstName}${c.lastName ? ` ${c.lastName}` : ""}`
                          : undefined;
                        const suffix = name ? `${name} <${c.email}>` : c.email;
                        setRecipientsText((prev) => (prev ? `${prev}, ${suffix}` : suffix));
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-neutral-100"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-[9px] font-semibold text-white">
                        {(c.firstName?.[0] ?? c.email[0]).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-neutral-900">
                          {c.firstName ? `${c.firstName} ${c.lastName ?? ""}`.trim() : c.email}
                        </div>
                        <div className="truncate text-neutral-500">{c.email}</div>
                      </div>
                      <span className="text-[11px] text-neutral-400">Add</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </Field>

        <Field label="Subject">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject line"
            className="w-full bg-transparent text-[13px] font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
        </Field>

        <div className="flex flex-wrap items-center gap-1 border-b border-neutral-100 px-5 py-2">
          <ToolBtn icon={Bold} onClick={() => exec("bold")} />
          <ToolBtn icon={Italic} onClick={() => exec("italic")} />
          <ToolBtn icon={Underline} onClick={() => exec("underline")} />
          <Divider />
          <ToolBtn icon={List} onClick={() => exec("insertUnorderedList")} />
          <ToolBtn icon={AlignLeft} onClick={() => exec("justifyLeft")} />
          <ToolBtn icon={Link2} onClick={insertLink} />
          <Divider />
          <ToolBtn icon={ImageIcon} onClick={() => fileInputRef.current?.click()} />
          <ToolBtn icon={Paperclip} onClick={() => fileInputRef.current?.click()} />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFiles}
            className="hidden"
          />
          <div className="ml-auto flex items-center gap-1 rounded-md bg-neutral-100/80 px-2 py-1 text-[11px] text-neutral-600">
            <BookOpen className="h-3 w-3" strokeWidth={2} />
            {recipients.length} recipient{recipients.length === 1 ? "" : "s"}
          </div>
        </div>

        <div
          ref={bodyRef}
          contentEditable
          onInput={() => setBody(bodyRef.current?.innerHTML ?? "")}
          onBlur={() => setBody(bodyRef.current?.innerHTML ?? "")}
          data-placeholder="Write your message…"
          className="prose prose-sm min-h-[460px] w-full resize-y bg-transparent px-6 py-6 text-[14.5px] leading-[1.7] text-neutral-800 placeholder:text-neutral-400 focus:outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-neutral-400"
        />

        {(showTokenPreview || missingTokens.length > 0) && firstRecipient && (
          <div className="border-t border-neutral-100 px-5 py-3">
            <button
              type="button"
              onClick={() => setShowTokenPreview(!showTokenPreview)}
              className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-neutral-600 hover:text-neutral-900"
            >
              <FileText className="h-3 w-3" strokeWidth={2} />
              {showTokenPreview ? "Hide" : "Show"} token preview
              {missingTokens.length > 0 && (
                <span className="ml-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                  {missingTokens.length} missing
                </span>
              )}
            </button>
            {showTokenPreview && (
              <div className="space-y-2">
                <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="text-[11px] font-medium text-neutral-500">Resolving for:</span>
                    <span className="text-[12px] font-medium text-neutral-900">
                      {firstContact
                        ? `${firstContact.firstName ?? ""} ${firstContact.lastName ?? ""}`.trim() || firstContact.email
                        : firstRecipient.email}
                    </span>
                  </div>
                  {missingTokens.length > 0 && (
                    <div className="mb-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700">
                      No value for: {missingTokens.map((t) => `{{${t}}}`).join(", ")}
                    </div>
                  )}
                  <div className="text-[13px] leading-relaxed text-neutral-700">
                    {resolveTokens(subject || "(no subject)", firstContact) && (
                      <div className="mb-1 rounded bg-white px-2 py-1 text-[13px] font-medium text-neutral-800">
                        {resolveTokens(subject || "(no subject)", firstContact)}
                      </div>
                    )}
                    <div className="prose prose-sm rounded bg-white px-2 py-2">
                      {body
                        ? <div dangerouslySetInnerHTML={{ __html: resolveTokens(body, firstContact) }} />
                        : <span className="text-neutral-400">(empty body)</span>}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="space-y-2 border-t border-neutral-100 px-5 py-3">
            {attachments.map((a) => (
              <div
                key={a.id}
                className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-3 py-2"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-rose-50 text-rose-600">
                  <FileText className="h-3.5 w-3.5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-medium text-neutral-800">{a.name}</div>
                  <div className="text-[11px] text-neutral-500">{(a.size / 1024).toFixed(0)} KB</div>
                </div>
                <button
                  onClick={() => setAttachments((x) => x.filter((y) => y.id !== a.id))}
                  className="text-[11.5px] font-medium text-neutral-500 hover:text-neutral-900"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {quietWarning && (
          <div className="flex items-start gap-2 border-t border-amber-100 bg-amber-50/60 px-5 py-2.5 text-[12px] text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            {quietWarning}
          </div>
        )}
        <div className="flex items-center justify-between rounded-b-2xl border-t border-neutral-100 bg-neutral-50/60 px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => commit("now")}
              className="flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-neutral-800"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={2} />
              Send now
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setShowSchedule((v) => !v);
                  setShowQueueMenu(false);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[12.5px] font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <Calendar className="h-3.5 w-3.5" strokeWidth={2} />
                Schedule
                <ChevronDown className="h-3 w-3 text-neutral-400" strokeWidth={2.25} />
              </button>
              {showSchedule && (
                <div className="absolute bottom-full left-0 z-10 mb-2 w-72 rounded-xl border border-neutral-200 bg-white p-3 shadow-lg">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                    Send at
                  </div>
                  <input
                    type="datetime-local"
                    value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-neutral-200 px-2 py-1.5 text-[12.5px] focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      setShowSchedule(false);
                      commit("scheduled");
                    }}
                    className="mt-2 w-full rounded-md bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
                  >
                    Schedule send
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => commit("queued")}
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[12.5px] font-medium text-neutral-700 hover:bg-neutral-50"
              title={`Next slot: ${new Date(nextSlot).toLocaleString()}`}
            >
              <Clock className="h-3.5 w-3.5" strokeWidth={2} />
              Add to queue
            </button>

            <button
              onClick={() => commit("draft")}
              className="rounded-lg px-3 py-2 text-[12.5px] font-medium text-neutral-600 hover:bg-neutral-100"
            >
              Save draft
            </button>
          </div>
          <div className="flex items-center gap-3 text-[11.5px] text-neutral-500">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {mode === "edit" && existing?.status === "draft" ? "Auto-saving" : "Ready"}
            </span>
            <span>·</span>
            <span>{attachments.length} attachment{attachments.length === 1 ? "" : "s"}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-4 flex w-full max-w-[1100px] items-center justify-between text-[11.5px] text-neutral-500">
        <span>
          Next available queue slot:{" "}
          <span className="font-medium text-neutral-700">
            {new Date(nextSlot).toLocaleString()}
          </span>
        </span>
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 hover:text-neutral-900"
        >
          <X className="h-3 w-3" strokeWidth={2} />
          Discard & close
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 border-b border-neutral-100 px-5 py-3">
      <span className="mt-1 w-14 shrink-0 text-[11.5px] font-medium uppercase tracking-wide text-neutral-400">
        {label}
      </span>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function ToolBtn({ icon: Icon, onClick }: { icon: any; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2} />
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-4 w-px bg-neutral-200" />;
}

function pad(n: number) {
  return n.toString().padStart(2, "0");
}
function toLocalInput(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
function defaultScheduleInput() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toLocalInput(d.getTime());
}
