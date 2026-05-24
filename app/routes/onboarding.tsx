import { useState } from "react";
import { useNavigate } from "react-router";
import { Building2 } from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useStore } from "../lib/store";
import { createDbAdapter } from "../lib/db.supabase";
import { toast } from "../lib/toast";

export function meta() {
  return [{ title: "Create your workspace — Postr" }];
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 32);
}

export default function Onboarding() {
  const navigate = useNavigate();
  const createWorkspace = useStore((s) => s.createWorkspace);
  const workspaces = useStore((s) => s.workspaces);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveSlug = touched ? slug : slugify(name);
  const collision = workspaces.some((w) => w.slug === effectiveSlug);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !effectiveSlug || collision || busy) return;
    setError(null);
    setBusy(true);
    try {
      if (isSupabaseConfigured) {
        const { data: sessData, error: sessErr } = await supabase().auth.getSession();
        if (sessErr || !sessData.session) {
          throw new Error("No active session. Sign in and try again.");
        }
        if (sessData.session.user.id !== useStore.getState().currentUserId) {
          throw new Error(
            `Session user (${sessData.session.user.id}) doesn't match store currentUserId (${useStore.getState().currentUserId}). Sign out and back in.`
          );
        }

        const adapter = createDbAdapter(supabase());

        // If the user already has a workspace server-side, don't recreate —
        // they're stuck on /onboarding only because hydration hadn't run yet.
        const existing = await adapter
          .listMembersByUser(sessData.session.user.id)
          .catch(() => []);
        if (existing.length > 0) {
          await useStore.getState().hydrateFromSupabase(adapter);
          navigate("/app/outbox", { replace: true });
          return;
        }

        // Server first — if the insert is rejected we don't want a phantom
        // workspace lingering in the local store and trapping the user in
        // a loop. Local state mirrors the server result.
        const wsId = crypto.randomUUID();
        await adapter.createWorkspace({
          id: wsId,
          name: name.trim(),
          slug: effectiveSlug,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          userId: useStore.getState().currentUserId,
        });
        await adapter.createProject({
          workspaceId: wsId,
          name: "General",
          color: "#3b82f6",
        });

        // Re-hydrate from server so the store has the canonical state,
        // including the membership row written by the auto-owner trigger.
        await useStore.getState().hydrateFromSupabase(adapter);
      } else {
        // Local-dev fallback: no Supabase, optimistic-only.
        createWorkspace({
          name: name.trim(),
          slug: effectiveSlug,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
      }
      navigate("/onboarding/connect-resend", { replace: true });
    } catch (err: any) {
      const msg = err?.message ?? String(err);
      console.error("Workspace creation failed:", err);
      setError(
        msg.toLowerCase().includes("row-level security")
          ? "Server refused the workspace insert (RLS). Apply the latest Supabase migrations and try again."
          : msg
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell step={1} of={2} title="Create your workspace">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label>Company name</Label>
          <input
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Acme Co."
            className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-2 text-[13px] text-neutral-900 focus:border-neutral-400 focus:outline-none"
          />
        </div>

        <div>
          <Label>Workspace handle</Label>
          <div className="mt-1 flex items-center rounded-lg border border-neutral-200 px-3 py-2 focus-within:border-neutral-400">
            <span className="text-[12.5px] text-neutral-400">postr.app/</span>
            <input
              value={effectiveSlug}
              onChange={(e) => {
                setSlug(slugify(e.target.value));
                setTouched(true);
              }}
              placeholder="acme"
              className="ml-0.5 flex-1 bg-transparent text-[13px] text-neutral-900 focus:outline-none"
            />
          </div>
          {collision && (
            <div className="mt-1 text-[11.5px] text-rose-600">
              That handle is taken — try another.
            </div>
          )}
          <div className="mt-1 text-[11px] text-neutral-500">
            Lowercase, 3–32 characters. We auto-generate from the name; tweak if
            you want.
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !name.trim() || !effectiveSlug || collision || effectiveSlug.length < 3}
          className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-[13px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {busy ? "Creating…" : "Continue"}
        </button>
      </form>
    </Shell>
  );
}

export function Shell({
  step,
  of,
  title,
  children,
}: {
  step: number;
  of: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 font-sans">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <div className="text-[20px] font-semibold tracking-tight">postr</div>
          <div className="text-[11.5px] uppercase tracking-wide text-neutral-500">
            Step {step} of {of}
          </div>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600">
              <Building2 className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="text-[16px] font-semibold tracking-tight text-neutral-900">
                {title}
              </h1>
              <p className="mt-0.5 text-[12.5px] text-neutral-500">
                You can change any of this later in Settings.
              </p>
            </div>
          </div>
          {children}
        </div>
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
