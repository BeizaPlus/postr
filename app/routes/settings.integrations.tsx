import { useState } from "react";
import {
  CheckCircle2,
  Globe,
  AlertCircle,
  RefreshCcw,
} from "lucide-react";
import { Topbar } from "../components/Topbar";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";

export function meta() {
  return [{ title: "Integrations — Postr" }];
}

export default function IntegrationsSettings() {
  const activeWorkspace = useStore((s) => s.activeWorkspace);
  const domainsForActiveWorkspace = useStore((s) => s.domainsForActiveWorkspace);
  const markResendConnected = useStore((s) => s.markResendConnected);
  const setAdapter = useStore((s) => s.setAdapter);
  const hydrateFromSupabase = useStore((s) => s.hydrateFromSupabase);

  const workspace = activeWorkspace();
  const domains = domainsForActiveWorkspace();
  const connected = workspace?.resendConnected ?? false;

  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  async function handleSync() {
    if (!isSupabaseConfigured || !workspace) return;
    setSyncing(true);
    setSyncError(null);
    try {
      const sb = supabase();
      const { createDbAdapter } = await import("../lib/db.supabase");
      const adapter = createDbAdapter(sb);

      const remoteWs = await adapter.getWorkspace(workspace.id).catch(() => null);
      if (!remoteWs) {
        await adapter.createWorkspace({
          id: workspace.id, name: workspace.name, slug: workspace.slug,
          timezone: workspace.timezone,
          userId: useStore.getState().currentUserId,
        });
        // re-create local projects in Supabase too
        const projects = useStore.getState().projects.filter((p) => p.workspaceId === workspace.id);
        for (const p of projects) {
          await adapter.createProject({ workspaceId: workspace.id, name: p.name, color: p.color }).catch(() => {});
        }
      }

      const { error } = await sb.functions.invoke("resend-sync-domains", {
        body: { workspaceId: workspace.id },
      });
      if (error) {
        setSyncError(error.message || "Sync failed");
        toast.error({ title: "Domain sync failed", description: error.message });
        setSyncing(false);
        return;
      }
      markResendConnected();
      setAdapter(adapter);
      await hydrateFromSupabase(adapter);
      toast.success({ title: "Domains synced", description: "Resend domains have been updated." });
    } catch (err: any) {
      setSyncError(err.message || "Something went wrong");
    }
    setSyncing(false);
  }

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Settings", to: "/app/settings" },
          { label: "Integrations", current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[760px] space-y-4">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <header className="mb-4 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                  <Globe className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-neutral-900">
                    Resend
                  </h2>
                  <p className="text-[12px] text-neutral-500">
                    Sending provider. Configured at the infrastructure level.
                  </p>
                </div>
              </div>
              {connected ? (
                <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/60">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={2.5} />
                  Connected
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200/60">
                  <AlertCircle className="h-3 w-3" strokeWidth={2.5} />
                  Not connected
                </span>
              )}
            </header>

            <div className="space-y-3">
              <p className="text-[12.5px] leading-relaxed text-neutral-600">
                The Resend API key is set as a Supabase secret. Domains are synced
                automatically from your Resend account.
              </p>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-[12.5px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                <RefreshCcw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} strokeWidth={2} />
                {syncing ? "Syncing…" : "Sync domains"}
              </button>
              {syncError && (
                <div className="rounded-md bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
                  {syncError}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <header className="mb-3 flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-neutral-500" strokeWidth={1.75} />
              <h2 className="text-[13px] font-semibold text-neutral-900">
                Domains
              </h2>
              <span className="ml-auto text-[11px] text-neutral-500">
                Synced from Resend
              </span>
            </header>
            {domains.length === 0 ? (
              <div className="rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center text-[12.5px] text-neutral-500">
                No domains found. Click "Sync domains" above to pull from Resend.
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {domains.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between py-2.5 text-[12.5px]"
                  >
                    <span className="font-medium text-neutral-900">{d.name}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${
                        d.status === "verified"
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60"
                          : "bg-amber-50 text-amber-700 ring-1 ring-amber-200/60"
                      }`}
                    >
                      {d.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}