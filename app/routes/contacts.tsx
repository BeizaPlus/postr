import { useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import {
  Users,
  Search,
  Plus,
  Mail,
  Tag,
  X,
  Trash2,
  Pencil,
  Save,
  Upload,
  Check,
  Building2,
} from "lucide-react";
import { Topbar } from "../components/Topbar";
import { Select } from "../components/Select";
import { useStore } from "../lib/store";
import { useCanEdit } from "../lib/permissions";
import type { Contact } from "../lib/types";
import { toast } from "../lib/toast";

export function meta() {
  return [{ title: "Contacts — Postr" }];
}

export default function Contacts() {
  const contacts = useStore((s) => s.contacts);
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId);
  const addContact = useStore((s) => s.addContact);
  const updateContact = useStore((s) => s.updateContact);
  const deleteContact = useStore((s) => s.deleteContact);
  const canEdit = useCanEdit();

  const wsContacts = useMemo(
    () => contacts.filter((c) => c.workspaceId === activeWorkspaceId),
    [contacts, activeWorkspaceId]
  );

  const [query, setQuery] = useState("");
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of wsContacts) for (const t of c.tags) set.add(t);
    return [...set].sort();
  }, [wsContacts]);

  const filtered = useMemo(() => {
    let list = wsContacts;
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(
        (c) =>
          c.email.toLowerCase().includes(q) ||
          c.firstName?.toLowerCase().includes(q) ||
          c.lastName?.toLowerCase().includes(q) ||
          c.company?.toLowerCase().includes(q)
      );
    }
    if (filterTag) list = list.filter((c) => c.tags.includes(filterTag));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }, [wsContacts, query, filterTag]);

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Contacts", current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[960px]">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight text-neutral-900">
                Contacts
              </h1>
              <p className="mt-1 text-[12.5px] text-neutral-500">
                {wsContacts.length} contact{wsContacts.length === 1 ? "" : "s"}
              </p>
            </div>
            {canEdit && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowImport(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12px] font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={2} />
                  Import CSV
                </button>
                <button
                  onClick={() => setShowAdd(true)}
                  className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                  Add contact
                </button>
              </div>
            )}
          </div>

          <div className="mb-4 flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" strokeWidth={2} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, or company"
                className="h-9 w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-3 text-[12.5px] placeholder:text-neutral-400 focus:border-neutral-300 focus:outline-none"
              />
            </div>
            <Select
              value={filterTag ?? ""}
              onChange={(e) => setFilterTag(e.target.value || null)}
              className="h-9 rounded-lg px-2.5 text-[12px]"
            >
              <option value="">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </div>

          {showImport && (
            <ImportWizard
              onImport={(contacts) => {
                for (const c of contacts) addContact(c);
                toast.success({ title: "Contacts imported", description: `${contacts.length} contact${contacts.length === 1 ? "" : "s"} added.` });
                setShowImport(false);
              }}
              onCancel={() => setShowImport(false)}
            />
          )}

          {showAdd && (
            <ContactForm
              onSave={(data) => {
                addContact(data);
                toast.success({ title: "Contact added", description: data.email });
                setShowAdd(false);
              }}
              onCancel={() => setShowAdd(false)}
            />
          )}

          <div className="space-y-2">
            {filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-14 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                  <Users className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <p className="mt-3 text-[13px] font-medium text-neutral-900">No contacts found</p>
                <p className="mt-1 text-[12px] text-neutral-500">
                  {query || filterTag ? "Try different search terms." : "Add your first contact to get started."}
                </p>
              </div>
            )}
            {filtered.map((c) =>
              editingId === c.id ? (
                <ContactEditForm
                  key={c.id}
                  contact={c}
                  onSave={(patch) => {
                    updateContact(c.id, patch);
                    toast.success({ title: "Contact updated", description: c.email });
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <ContactCard
                  key={c.id}
                  contact={c}
                  canEdit={canEdit}
                  onEdit={() => setEditingId(c.id)}
                  onDelete={() => { deleteContact(c.id); toast.success({ title: "Contact deleted", description: c.email }); }}
                />
              )
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function ContactCard({
  contact,
  canEdit,
  onEdit,
  onDelete,
}: {
  contact: Contact;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-[12px] font-semibold text-white">
        {(contact.firstName?.[0] ?? contact.email[0]).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[13.5px] font-semibold text-neutral-900">
            {contact.firstName || contact.lastName
              ? `${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim()
              : contact.email}
          </span>
          {contact.company && (
            <span className="flex items-center gap-1 text-[11.5px] text-neutral-500">
              <Building2 className="h-3 w-3" strokeWidth={1.75} />
              {contact.company}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[12px] text-neutral-500">
          <span className="flex items-center gap-1">
            <Mail className="h-3 w-3" strokeWidth={1.75} />
            {contact.email}
          </span>
        </div>
        {contact.tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {contact.tags.map((t) => (
              <span
                key={t}
                className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
      {canEdit && (
        <>
          <button
            onClick={onEdit}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </>
      )}
    </div>
  );
}

function ContactForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<Contact>;
  onSave: (data: Omit<Contact, "id" | "createdAt" | "workspaceId">) => void;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(initial?.email ?? "");
  const [firstName, setFirstName] = useState(initial?.firstName ?? "");
  const [lastName, setLastName] = useState(initial?.lastName ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [tagsStr, setTagsStr] = useState(initial?.tags?.join(", ") ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    onSave({
      email: email.trim().toLowerCase(),
      firstName: firstName.trim() || undefined,
      lastName: lastName.trim() || undefined,
      company: company.trim() || undefined,
      tags: tagsStr.split(",").map((t) => t.trim()).filter(Boolean),
      attrs: {},
    });
  }

  return (
    <form onSubmit={submit} className="mb-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Email *</Label>
          <input required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@company.com" className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none" />
        </div>
        <div>
          <Label>First name</Label>
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jane" className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none" />
        </div>
        <div>
          <Label>Last name</Label>
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe" className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none" />
        </div>
        <div>
          <Label>Company</Label>
          <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Co." className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none" />
        </div>
        <div className="sm:col-span-2">
          <Label>Tags (comma-separated)</Label>
          <input value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} placeholder="partner, active, q2" className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] focus:outline-none" />
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-[12px] text-neutral-600 hover:bg-neutral-100">Cancel</button>
        <button type="submit" className="flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800">
          <Save className="h-3.5 w-3.5" strokeWidth={2} />
          Save
        </button>
      </div>
    </form>
  );
}

function ContactEditForm({
  contact,
  onSave,
  onCancel,
}: {
  contact: Contact;
  onSave: (patch: Partial<Contact>) => void;
  onCancel: () => void;
}) {
  return (
    <ContactForm
      initial={contact}
      onSave={(data) => onSave(data)}
      onCancel={onCancel}
    />
  );
}

function ImportWizard({
  onImport,
  onCancel,
}: {
  onImport: (contacts: Omit<Contact, "id" | "createdAt" | "workspaceId">[]) => void;
  onCancel: () => void;
}) {
  const [raw, setRaw] = useState("");
  const [preview, setPreview] = useState<Record<string, string>[] | null>(null);

  function parse() {
    const lines = raw.trim().split("\n");
    if (lines.length < 2) return;
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const rows = lines.slice(1).map((line) => {
      const vals = line.split(",").map((v) => v.trim());
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = vals[i] ?? ""; });
      return row;
    });
    setPreview(rows);
  }

  function doImport() {
    if (!preview) return;
    const imported = preview
      .filter((r) => r.email)
      .map((r) => ({
        email: r.email.toLowerCase(),
        firstName: r.first_name || r.firstname || r.first || undefined,
        lastName: r.last_name || r.lastname || r.last || undefined,
        company: r.company || r.organization || undefined,
        tags: (r.tags || "")
          .split(";")
          .map((t: string) => t.trim())
          .filter(Boolean),
        attrs: {} as Record<string, string>,
      }));
    onImport(imported);
  }

  return (
    <div className="mb-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
      <h3 className="mb-2 text-[13px] font-semibold text-neutral-900">Import CSV</h3>
      <p className="mb-3 text-[11.5px] text-neutral-500">
        Paste CSV data with columns: <code className="rounded bg-neutral-200 px-1 py-0.5 text-[11px]">email</code>, <code className="rounded bg-neutral-200 px-1 py-0.5 text-[11px]">first_name</code>, <code className="rounded bg-neutral-200 px-1 py-0.5 text-[11px]">last_name</code>, <code className="rounded bg-neutral-200 px-1 py-0.5 text-[11px]">company</code>, <code className="rounded bg-neutral-200 px-1 py-0.5 text-[11px]">tags</code>
      </p>
      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        rows={5}
        placeholder={`email,first_name,last_name,company,tags\njane@acme.com,Jane,Doe,Acme Co.,partner;active\njohn@example.com,John,Smith,Example Inc.,client`}
        className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[12px] font-mono focus:outline-none"
      />
      {preview && (
        <div className="mt-3">
          <p className="mb-1 text-[11.5px] text-neutral-600">
            {preview.length} row{preview.length === 1 ? "" : "s"} parsed
          </p>
          <div className="max-h-32 overflow-y-auto rounded-lg border border-neutral-200 bg-white">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-left">
                  <th className="px-2 py-1 font-medium text-neutral-600">Email</th>
                  <th className="px-2 py-1 font-medium text-neutral-600">Name</th>
                  <th className="px-2 py-1 font-medium text-neutral-600">Company</th>
                  <th className="px-2 py-1 font-medium text-neutral-600">Tags</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 10).map((r, i) => (
                  <tr key={i} className="border-b border-neutral-100">
                    <td className="px-2 py-1">{r.email}</td>
                    <td className="px-2 py-1">{[r.first_name || r.firstname || r.first, r.last_name || r.lastname || r.last].filter(Boolean).join(" ")}</td>
                    <td className="px-2 py-1">{r.company || r.organization}</td>
                    <td className="px-2 py-1">{r.tags}</td>
                  </tr>
                ))}
                {preview.length > 10 && (
                  <tr><td colSpan={4} className="px-2 py-1 text-neutral-400 italic">…and {preview.length - 10} more</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button onClick={onCancel} className="rounded-lg px-3 py-1.5 text-[12px] text-neutral-600 hover:bg-neutral-100">Cancel</button>
        {preview ? (
          <button onClick={doImport} className="flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800">
            <Check className="h-3.5 w-3.5" strokeWidth={2} />
            Import {preview.length} contact{preview.length === 1 ? "" : "s"}
          </button>
        ) : (
          <button onClick={parse} className="flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-neutral-800">
            Preview
          </button>
        )}
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">
      {children}
    </div>
  );
}
