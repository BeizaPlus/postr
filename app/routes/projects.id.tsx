import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Plus, PlayCircle, PauseCircle, Trash2, ArrowLeft, Save, Clock, Mail, Pencil, X } from "lucide-react";
import { Topbar } from "../components/Topbar";
import { Select } from "../components/Select";
import { useStore } from "../lib/store";
import type { PostingSlot } from "../lib/types";
import { toast } from "../lib/toast";

const COMMON_TZ = [
  "UTC", "Africa/Lagos", "America/New_York", "America/Chicago", "America/Denver",
  "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Tokyo",
  "Asia/Shanghai", "Asia/Kolkata", "Australia/Sydney",
];

const PROJECT_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899",
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function meta() {
  return [{ title: "Project — Postr" }];
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const getProject = useStore((s) => s.getProject);
  const slots = useStore((s) => s.slots);
  const sendersForProject = useStore((s) => s.sendersForProject);
  const domainsForActiveWorkspace = useStore((s) => s.domainsForActiveWorkspace);
  const updateProject = useStore((s) => s.updateProject);
  const deleteProject = useStore((s) => s.deleteProject);
  const upsertSlot = useStore((s) => s.upsertSlot);
  const deleteSlot = useStore((s) => s.deleteSlot);
  const nextQueueSlotAt = useStore((s) => s.nextQueueSlotAt);
  const createSender = useStore((s) => s.createSender);
  const deleteSender = useStore((s) => s.deleteSender);
  const allEmails = useStore((s) => s.emails);
  const allTemplates = useStore((s) => s.templates);

  const project = getProject(id ?? "");
  const projectSlots = slots.filter((s) => s.projectId === id);
  const senders = sendersForProject(id ?? "");
  const verifiedDomains = domainsForActiveWorkspace().filter((d) => d.status === "verified");
  const nextSlot = id ? nextQueueSlotAt(id) : 0;

  const [adding, setAdding] = useState(false);
  const [newDay, setNewDay] = useState<PostingSlot["dayOfWeek"]>(1);
  const [newHour, setNewHour] = useState(9);
  const [newMinute, setNewMinute] = useState(0);

  const [addingSender, setAddingSender] = useState(false);
  const [newSenderDomain, setNewSenderDomain] = useState(verifiedDomains[0]?.id ?? "");
  const [newSenderName, setNewSenderName] = useState("");
  const [newSenderLocalPart, setNewSenderLocalPart] = useState("");
  const [newSenderReplyTo, setNewSenderReplyTo] = useState("");
  const [newSenderSignature, setNewSenderSignature] = useState("");

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(project?.name ?? "");
  const [editColor, setEditColor] = useState(project?.color ?? "#3b82f6");
  const [editTimezone, setEditTimezone] = useState(project?.timezone ?? "UTC");

  function startEditing() {
    if (!project) return;
    setEditName(project.name);
    setEditColor(project.color);
    setEditTimezone(project.timezone);
    setEditing(true);
  }

  function saveEdit() {
    if (!project) return;
    const name = editName.trim();
    if (!name) return;
    updateProject(project.id, { name, color: editColor, timezone: editTimezone });
    setEditing(false);
  }

  function handleDeleteProject() {
    if (!project) return;
    const projectEmails = allEmails.filter((e) => e.projectId === project.id);
    const projectTemplates = allTemplates.filter((t) => t.projectId === project.id);
    const msg = [
      `Delete project "${project.name}"?`,
      "",
      "This permanently destroys:",
      `  • ${senders.length} sender${senders.length === 1 ? "" : "s"}`,
      `  • ${projectSlots.length} posting slot${projectSlots.length === 1 ? "" : "s"}`,
      `  • ${projectTemplates.length} template${projectTemplates.length === 1 ? "" : "s"}`,
      `  • ${projectEmails.length} email${projectEmails.length === 1 ? "" : "s"} (incl. sent history)`,
      "",
      "This cannot be undone.",
    ].join("\n");
    if (!confirm(msg)) return;
    deleteProject(project.id);
    navigate("/app/projects", { replace: true });
  }

  if (!project) {
    return (
      <>
        <Topbar breadcrumb={[{ label: "Workspace", to: "/app/outbox" }, { label: "Projects", to: "/app/projects" }, { label: "Not found", current: true }]} />
        <div className="flex flex-1 items-center justify-center text-[13px] text-neutral-500">
          Project not found.
        </div>
      </>
    );
  }

  function addSlot() {
    if (!project) return;
    upsertSlot({ projectId: project.id, dayOfWeek: newDay, hour: newHour, minute: newMinute });
    toast.success({ title: "Slot added" });
    setAdding(false);
  }

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Projects", to: "/app/projects" },
          { label: project.name, current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[760px] space-y-6">
          <button
            onClick={() => navigate("/app/projects")}
            className="flex items-center gap-1.5 text-[12px] text-neutral-500 hover:text-neutral-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
            Back to projects
          </button>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            {editing ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[14px] font-semibold text-neutral-900">Edit project</h2>
                  <button
                    onClick={() => setEditing(false)}
                    className="text-neutral-400 hover:text-neutral-700"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                </div>
                <div>
                  <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Name</label>
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-2 text-[13px] focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Color</label>
                    <div className="mt-1 flex items-center gap-2">
                      {PROJECT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditColor(c)}
                          className={`h-7 w-7 rounded-lg ${editColor === c ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-neutral-200"}`}
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex-1">
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Timezone</label>
                    <Select value={editTimezone} onChange={(e) => setEditTimezone(e.target.value)} className="mt-1 w-full text-[12px]">
                      {COMMON_TZ.map((tz) => (
                        <option key={tz} value={tz}>{tz}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={saveEdit}
                    disabled={!editName.trim()}
                    className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-[12px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" strokeWidth={2} />
                    Save
                  </button>
                  <button
                    onClick={() => setEditing(false)}
                    className="rounded-lg border border-neutral-200 px-3 py-2 text-[12px] font-medium text-neutral-600 hover:bg-neutral-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className="h-10 w-10 shrink-0 rounded-xl"
                    style={{ background: project.color }}
                  />
                  <div>
                    <h1 className="text-[16px] font-semibold text-neutral-900">
                      {project.name}
                    </h1>
                    <p className="mt-0.5 text-[12px] text-neutral-500">
                      {project.timezone}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={startEditing}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-50"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                    Edit
                  </button>
                  <button
                    onClick={() => updateProject(project.id, { queuePaused: !project.queuePaused })}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                      project.queuePaused
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 hover:bg-emerald-100"
                        : "bg-amber-50 text-amber-700 ring-1 ring-amber-200/60 hover:bg-amber-100"
                    }`}
                  >
                    {project.queuePaused ? (
                      <PlayCircle className="h-3.5 w-3.5" strokeWidth={2} />
                    ) : (
                      <PauseCircle className="h-3.5 w-3.5" strokeWidth={2} />
                    )}
                    {project.queuePaused ? "Resume queue" : "Pause queue"}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-neutral-50 p-4 text-[12.5px]">
              <div>
                <span className="text-neutral-500">Senders</span>
                <p className="mt-0.5 font-medium text-neutral-900">{senders.length}</p>
              </div>
              <div>
                <span className="text-neutral-500">Posting slots</span>
                <p className="mt-0.5 font-medium text-neutral-900">{projectSlots.length}</p>
              </div>
              <div>
                <span className="text-neutral-500">Queue</span>
                <p className="mt-0.5 font-medium text-neutral-900">
                  {project.queuePaused ? "Paused" : "Active"}
                </p>
              </div>
              <div>
                <span className="text-neutral-500">Next slot</span>
                <p className="mt-0.5 font-medium text-neutral-900">
                  {nextSlot > 0
                    ? new Date(nextSlot).toLocaleString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "—"}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-neutral-900">
                Posting schedule
              </h2>
              <button
                onClick={() => {
                  setAdding(true);
                  setNewDay(1);
                  setNewHour(9);
                  setNewMinute(0);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                Add slot
              </button>
            </div>

            {adding && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <Select
                  value={newDay}
                  onChange={(e) => setNewDay(Number(e.target.value) as PostingSlot["dayOfWeek"])}
                  className="text-[12px]"
                >
                  {DAY_NAMES.map((name, i) => (
                    <option key={i} value={i}>{name}</option>
                  ))}
                </Select>
                <Select
                  value={newHour}
                  onChange={(e) => setNewHour(Number(e.target.value))}
                  className="text-[12px]"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>{h.toString().padStart(2, "0")}</option>
                  ))}
                </Select>
                <span className="text-neutral-400">:</span>
                <Select
                  value={newMinute}
                  onChange={(e) => setNewMinute(Number(e.target.value))}
                  className="text-[12px]"
                >
                  {[0, 15, 30, 45].map((m) => (
                    <option key={m} value={m}>{m.toString().padStart(2, "0")}</option>
                  ))}
                </Select>
                <button
                  onClick={addSlot}
                  className="flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
                >
                  <Save className="h-3.5 w-3.5" strokeWidth={2} />
                  Add
                </button>
                <button
                  onClick={() => setAdding(false)}
                  className="text-[12px] text-neutral-500 hover:text-neutral-900"
                >
                  Cancel
                </button>
              </div>
            )}

            {projectSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center text-[12.5px] text-neutral-500">
                No posting slots. Add one above to start queueing emails.
              </div>
            ) : (
              <div className="space-y-1">
                {projectSlots
                  .slice()
                  .sort((a, b) => a.dayOfWeek * 1440 + a.hour * 60 + a.minute - (b.dayOfWeek * 1440 + b.hour * 60 + b.minute))
                  .map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-3 rounded-lg border border-neutral-100 px-3 py-2.5"
                    >
                      <Clock className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
                      <span className="text-[13px] font-medium text-neutral-900">
                        {DAY_NAMES[s.dayOfWeek]}
                      </span>
                      <span className="text-[13px] text-neutral-700">
                        {s.hour.toString().padStart(2, "0")}:{s.minute.toString().padStart(2, "0")}
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        ({s.hour > 12 ? `${s.hour - 12}:${s.minute.toString().padStart(2, "0")} PM` : `${s.hour === 0 ? 12 : s.hour}:${s.minute.toString().padStart(2, "0")} ${s.hour < 12 ? "AM" : "PM"}`})
                      </span>
                      <button
                        onClick={() => { deleteSlot(s.id); toast.success({ title: "Slot removed" }); }}
                        className="ml-auto text-neutral-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-neutral-500" strokeWidth={1.75} />
                <h2 className="text-[14px] font-semibold text-neutral-900">
                  Senders
                </h2>
              </div>
              <button
                onClick={() => setAddingSender(true)}
                className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                Add sender
              </button>
            </div>

            {addingSender && (
              <div className="mb-4 space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Domain</label>
                    <Select
                      value={newSenderDomain}
                      onChange={(e) => setNewSenderDomain(e.target.value)}
                      className="mt-1 w-full text-[12px]"
                    >
                      {verifiedDomains.length === 0 ? (
                        <option value="">No verified domains — connect Resend</option>
                      ) : (
                        verifiedDomains.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))
                      )}
                    </Select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">From name</label>
                    <input
                      value={newSenderName}
                      onChange={(e) => setNewSenderName(e.target.value)}
                      placeholder="Mickey at Acme"
                      className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[12px] focus:border-neutral-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">From email (local part)</label>
                    <div className="mt-1 flex items-center rounded-lg border border-neutral-200 bg-white px-3 py-1.5 focus-within:border-neutral-400">
                      <input
                        value={newSenderLocalPart}
                        onChange={(e) => setNewSenderLocalPart(e.target.value.replace(/[^a-z0-9._+-]/g, ""))}
                        placeholder="hello"
                        className="w-full bg-transparent text-[12px] focus:outline-none"
                      />
                      <span className="text-[11px] text-neutral-400">@{verifiedDomains.find((d) => d.id === newSenderDomain)?.name ?? "domain"}</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Reply-to (optional)</label>
                    <input
                      value={newSenderReplyTo}
                      onChange={(e) => setNewSenderReplyTo(e.target.value)}
                      placeholder="mickey@acme.co"
                      className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[12px] focus:border-neutral-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Signature (optional)</label>
                  <textarea
                    value={newSenderSignature}
                    onChange={(e) => setNewSenderSignature(e.target.value)}
                    placeholder="— Mickey&#10;Acme Co."
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[12px] focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (!newSenderDomain || !newSenderName.trim() || !newSenderLocalPart.trim()) return;
                      createSender({
                        projectId: project.id,
                        resendDomainId: newSenderDomain,
                        fromName: newSenderName.trim(),
                        fromLocalPart: newSenderLocalPart.trim(),
                        replyTo: newSenderReplyTo.trim() || undefined,
                        signature: newSenderSignature.trim() || undefined,
                      });
                      toast.success({ title: "Sender created", description: `${newSenderName.trim()} <${newSenderLocalPart.trim()}@${verifiedDomains.find(d => d.id === newSenderDomain)?.name ?? "domain"}>` });
                      setNewSenderName("");
                      setNewSenderLocalPart("");
                      setNewSenderReplyTo("");
                      setNewSenderSignature("");
                      setAddingSender(false);
                    }}
                    disabled={!newSenderDomain || !newSenderName.trim() || !newSenderLocalPart.trim()}
                    className="rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                  >
                    <Save className="mr-1 inline h-3 w-3" strokeWidth={2} />
                    Add sender
                  </button>
                  <button
                    onClick={() => setAddingSender(false)}
                    className="text-[12px] text-neutral-500 hover:text-neutral-900"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {senders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center text-[12.5px] text-neutral-500">
                No senders yet. Add one to start composing from this project.
              </div>
            ) : (
              <div className="space-y-1">
                {senders.map((sender) => (
                  <div key={sender.id} className="flex items-center gap-3 rounded-lg border border-neutral-100 px-3 py-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <Mail className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-neutral-900">
                        {sender.fromName}
                      </div>
                      <div className="text-[11.5px] text-neutral-500">
                        {sender.fromName} &lt;{sender.fromLocalPart}@{verifiedDomains.find((d) => d.id === sender.resendDomainId)?.name ?? "?"}&gt;
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (confirm(`Remove sender "${sender.fromName}"?`)) { deleteSender(sender.id); toast.success({ title: "Sender removed", description: sender.fromName }); }
                      }}
                      className="text-neutral-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5">
            <h2 className="text-[14px] font-semibold text-rose-900">Danger zone</h2>
            <p className="mt-1 text-[12px] text-rose-700">
              Deleting this project also destroys every sender, posting slot,
              template, and email (including sent history) that belongs to it.
              This is irreversible.
            </p>
            <button
              onClick={handleDeleteProject}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-[12px] font-medium text-white hover:bg-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
              Delete project
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
