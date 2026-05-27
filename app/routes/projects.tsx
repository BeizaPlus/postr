import { useState } from "react";
import { Link } from "react-router";
import {
  Building2,
  ChevronRight,
  Clock,
  PauseCircle,
  PlayCircle,
  Plus,
  X,
} from "lucide-react";
import { Select } from "../components/Select";
import { Topbar } from "../components/Topbar";
import { useStore } from "../lib/store";
import { useCanEdit } from "../lib/permissions";
import { toast } from "../lib/toast";

export function meta() {
  return [{ title: "Projects — Postr" }];
}

const COMMON_TZ = ["UTC", "Africa/Lagos", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Tokyo", "Asia/Shanghai", "Asia/Kolkata", "Australia/Sydney"];

export default function ProjectsList() {
  const projectsForActiveWorkspace = useStore((s) => s.projectsForActiveWorkspace);
  const createProject = useStore((s) => s.createProject);
  const updateProject = useStore((s) => s.updateProject);
  const slots = useStore((s) => s.slots);
  const projects = projectsForActiveWorkspace();
  const activeWorkspace = useStore((s) => s.activeWorkspace);
  const workspace = activeWorkspace();
  const canEdit = useCanEdit();

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const [newTz, setNewTz] = useState(workspace?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);

  function handleCreate() {
    if (!newName.trim()) return;
    createProject({ name: newName.trim(), color: newColor, timezone: newTz });
    toast.success({ title: "Project created", description: newName.trim() });
    setNewName("");
    setCreating(false);
  }

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Projects", current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[760px]">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight text-neutral-900">
                Projects
              </h1>
              <p className="mt-1 text-[12.5px] text-neutral-500">
                Each project has its own senders, posting schedule, and queue.
              </p>
            </div>
            {canEdit && (
              <button
                onClick={() => setCreating(true)}
                className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-[12px] font-medium text-white hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                New project
              </button>
            )}
          </div>

          {creating && (
            <div className="mb-4 rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-neutral-900">Create project</h2>
                <button onClick={() => setCreating(false)} className="text-neutral-400 hover:text-neutral-700">
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Name</label>
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                    placeholder="Weekly Newsletter"
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-2 text-[13px] focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Color</label>
                    <div className="mt-1 flex items-center gap-2">
                      {["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewColor(c)}
                          className={`h-7 w-7 rounded-lg ${newColor === c ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-neutral-200"}`}
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex-1">
                    <label className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">Timezone</label>
                    <Select value={newTz} onChange={(e) => setNewTz(e.target.value)} className="mt-1 w-full text-[12px]">
                      {COMMON_TZ.map((tz) => (
                        <option key={tz} value={tz}>{tz}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim()}
                  className="w-full rounded-lg bg-neutral-900 px-3 py-2 text-[13px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  Create project
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {projects.length === 0 && (
              <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-10 text-center text-[13px] text-neutral-500">
                No projects yet. Create one to start sending.
              </div>
            )}
            {projects.map((p) => {
              const projectSlots = slots.filter((s) => s.projectId === p.id);
              const slotCount = projectSlots.length;
              return (
                <Link
                  key={p.id}
                  to={`/app/projects/${p.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-neutral-300"
                >
                  <span
                    className="h-10 w-10 shrink-0 rounded-xl"
                    style={{ background: p.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold text-neutral-900">
                        {p.name}
                      </span>
                      {p.queuePaused ? (
                        <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200/60">
                          <PauseCircle className="h-3 w-3" strokeWidth={2} />
                          Paused
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200/60">
                          <PlayCircle className="h-3 w-3" strokeWidth={2} />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-[12px] text-neutral-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" strokeWidth={1.75} />
                        {p.timezone}
                      </span>
                      <span>
                        {slotCount} slot{slotCount === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      updateProject(p.id, { queuePaused: !p.queuePaused });
                    }}
                    className="shrink-0 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[11px] font-medium text-neutral-600 hover:bg-neutral-50"
                  >
                    {p.queuePaused ? "Resume" : "Pause"}
                  </button>
                  <ChevronRight className="h-4 w-4 shrink-0 text-neutral-300" strokeWidth={2} />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
