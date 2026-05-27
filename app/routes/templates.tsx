import { useState, useMemo } from "react";
import {
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Eye,
} from "lucide-react";
import { Topbar } from "../components/Topbar";
import { useStore } from "../lib/store";
import { useCanEdit } from "../lib/permissions";
import type { Template } from "../lib/types";
import { toast } from "../lib/toast";

export function meta() {
  return [{ title: "Templates — Postr" }];
}

export default function Templates() {
  const projects = useStore((s) => s.projects);
  const activeProjectId = useStore((s) => s.activeProjectId);
  const templatesForProject = useStore((s) => s.templatesForProject);
  const createTemplate = useStore((s) => s.createTemplate);
  const updateTemplate = useStore((s) => s.updateTemplate);
  const deleteTemplate = useStore((s) => s.deleteTemplate);
  const canEdit = useCanEdit();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const templates = templatesForProject(activeProjectId);

  const project = projects.find((p) => p.id === activeProjectId);

  const [formName, setFormName] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formBody, setFormBody] = useState("");

  function resetForm() {
    setFormName("");
    setFormSubject("");
    setFormBody("");
    setShowAdd(false);
    setEditingId(null);
  }

  function handleCreate() {
    if (!formName.trim()) return;
    createTemplate({
      projectId: activeProjectId,
      name: formName.trim(),
      subject: formSubject,
      body: formBody,
    });
    toast.success({ title: "Template created", description: formName.trim() });
    resetForm();
  }

  function handleUpdate(id: string) {
    updateTemplate(id, {
      name: formName.trim() || undefined,
      subject: formSubject,
      body: formBody,
    });
    toast.success({ title: "Template updated", description: formName.trim() });
    resetForm();
  }

  function startEdit(t: Template) {
    setFormName(t.name);
    setFormSubject(t.subject);
    setFormBody(t.body);
    setEditingId(t.id);
    setShowAdd(false);
  }

  const renderedSubject = useMemo(() => {
    if (!previewId) return null;
    const t = templates.find((x) => x.id === previewId);
    if (!t) return null;
    return t.subject;
  }, [previewId, templates]);

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Templates", current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[960px]">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight text-neutral-900">
                Templates
              </h1>
              <p className="mt-1 text-[12.5px] text-neutral-500">
                {project?.name ?? "—"} · {templates.length} template{templates.length === 1 ? "" : "s"}
              </p>
            </div>
            {canEdit && !showAdd && !editingId && (
              <button
                onClick={() => { resetForm(); setShowAdd(true); }}
                className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                New template
              </button>
            )}
          </div>

          {/* Add / Edit form */}
          {(showAdd || editingId) && (
            <div className="mb-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <h3 className="mb-3 text-[13px] font-semibold text-neutral-900">
                {editingId ? "Edit template" : "New template"}
              </h3>
              <div className="space-y-3">
                <div>
                  <Label>Name</Label>
                  <input
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Partnership intro"
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none"
                  />
                </div>
                <div>
                  <Label>Subject</Label>
                  <input
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="Quick intro — {{company}}"
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none"
                  />
                </div>
                <div>
                  <Label>Body</Label>
                  <textarea
                    value={formBody}
                    onChange={(e) => setFormBody(e.target.value)}
                    rows={8}
                    placeholder="Hi {{first_name}},&#10;&#10;I noticed {{company}} is doing great work..."
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] font-mono focus:outline-none resize-y"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={resetForm} className="rounded-lg px-3 py-1.5 text-[12px] text-neutral-600 hover:bg-neutral-100">
                    Cancel
                  </button>
                  <button
                    onClick={() => editingId ? handleUpdate(editingId) : handleCreate()}
                    className="flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
                  >
                    <Save className="h-3.5 w-3.5" strokeWidth={2} />
                    {editingId ? "Update" : "Create"}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {templates.length === 0 && !showAdd && (
              <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-14 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                  <BookOpen className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <p className="mt-3 text-[13px] font-medium text-neutral-900">No templates yet</p>
                <p className="mt-1 text-[12px] text-neutral-500">
                  Create reusable subject + body blocks with {`{{variable}}`} tokens.
                </p>
              </div>
            )}
            {templates.map((t) => (
              <div key={t.id} className="rounded-2xl border border-neutral-200 bg-white">
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-neutral-900">{t.name}</span>
                      {previewId === t.id && (
                        <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 ring-1 ring-blue-200/60">
                          Preview
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-neutral-500">{t.subject}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPreviewId(previewId === t.id ? null : t.id)}
                      className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                    {canEdit && (
                      <>
                        <button
                          onClick={() => startEdit(t)}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          onClick={() => { deleteTemplate(t.id); toast.success({ title: "Template deleted", description: t.name }); }}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {previewId === t.id && (
                  <div className="border-t border-neutral-100 px-4 py-3">
                    <div className="mb-2 text-[12px]">
                      <span className="font-medium text-neutral-700">Subject: </span>
                      <span className="text-neutral-600">{t.subject}</span>
                    </div>
                    <div className="whitespace-pre-wrap rounded-lg bg-neutral-50 px-3 py-2 text-[12.5px] leading-relaxed text-neutral-700 font-mono">
                      {t.body}
                    </div>
                    <p className="mt-2 text-[11px] text-neutral-400">
                      Variables like {`{{first_name}}`} are substituted at send time.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">
      {children}
    </div>
  );
}
