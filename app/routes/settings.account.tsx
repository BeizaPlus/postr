import { LogOut, Mail, ShieldCheck, User } from "lucide-react";
import { useNavigate } from "react-router";
import { Topbar } from "../components/Topbar";
import { signOut, useAuth } from "../lib/auth";
import { useStore } from "../lib/store";

export function meta() {
  return [{ title: "Account — Postr" }];
}

export default function AccountSettings() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentMember = useStore((s) => s.currentMember);
  const activeWorkspace = useStore((s) => s.activeWorkspace);
  const member = currentMember();
  const workspace = activeWorkspace();

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Settings", to: "/app/settings" },
          { label: "Account", current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[760px] space-y-4">
          <Card title="Profile" icon={User}>
            <Row label="Display name" value={user?.displayName ?? "—"} />
            <Row label="Email" value={user?.email ?? "—"} icon={Mail} />
          </Card>

          <Card title="Workspace access" icon={ShieldCheck}>
            <Row label="Workspace" value={workspace?.name ?? "—"} />
            <Row
              label="Role"
              value={
                member?.role ? (
                  <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-700">
                    {member.role}
                  </span>
                ) : (
                  "—"
                )
              }
            />
          </Card>

          <Card title="Session">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[12.5px] text-neutral-600">
                Sign out of this browser. Active sends are unaffected.
              </div>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
                Sign out
              </button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: any;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <header className="mb-3 flex items-center gap-2">
        {Icon && (
          <Icon className="h-3.5 w-3.5 text-neutral-500" strokeWidth={1.75} />
        )}
        <h2 className="text-[13px] font-semibold text-neutral-900">{title}</h2>
      </header>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Row({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: any;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <span className="flex items-center gap-1.5 text-[13px] text-neutral-900">
        {Icon && <Icon className="h-3.5 w-3.5 text-neutral-400" strokeWidth={2} />}
        {value}
      </span>
    </div>
  );
}
