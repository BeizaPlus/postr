import { useState } from "react";
import { Topbar } from "../components/Topbar";
import { Select } from "../components/Select";
import { useStore } from "../lib/store";
import type { MemberRole } from "../lib/types";
import { X, Mail, Shield, ShieldCheck, ShieldHalf, Eye, Plus, Clock, Send } from "lucide-react";
import { toast } from "../lib/toast";

const roleIcons: Record<MemberRole, typeof Shield> = {
  owner: ShieldCheck,
  admin: ShieldHalf,
  member: Shield,
  viewer: Eye,
};

const roleColors: Record<MemberRole, string> = {
  owner: "text-amber-700 bg-amber-50 ring-amber-200/60",
  admin: "text-blue-700 bg-blue-50 ring-blue-200/60",
  member: "text-violet-700 bg-violet-50 ring-violet-200/60",
  viewer: "text-neutral-600 bg-neutral-100 ring-neutral-200/60",
};

export function meta() {
  return [{ title: "Team — Postr" }];
}

export default function TeamSettings() {
  const members = useStore((s) => s.members);
  const invites = useStore((s) => s.invites);
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId);
  const currentUserId = useStore((s) => s.currentUserId);
  const currentMember = useStore((s) => s.currentMember);
  const inviteMember = useStore((s) => s.inviteMember);
  const revokeInvite = useStore((s) => s.revokeInvite);
  const updateMemberRole = useStore((s) => s.updateMemberRole);
  const removeMember = useStore((s) => s.removeMember);
  const activeWorkspace = useStore((s) => s.activeWorkspace);

  const ws = activeWorkspace();
  const me = currentMember();
  const wsMembers = members.filter((m) => m.workspaceId === activeWorkspaceId);
  const wsInvites = invites.filter((i) => i.workspaceId === activeWorkspaceId && !i.acceptedAt);
  const isAdmin = me?.role === "owner" || me?.role === "admin";

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("member");
  const [submitting, setSubmitting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const email = inviteEmail.trim();
    if (!email) return;
    setSubmitting(true);
    try {
      await inviteMember({ email, role: inviteRole });
      toast.success({
        title: "Invite sent",
        description: `${email} will receive an email to join as ${inviteRole}.`,
      });
      setInviteEmail("");
      setInviteRole("member");
      setShowInvite(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not send invite.";
      toast.error({ title: "Invite failed", description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend(inviteId: string, email: string, role: MemberRole) {
    setSubmitting(true);
    try {
      // Re-inviting refreshes the token and expiry server-side and re-sends
      // the email, so the existing row is recycled rather than duplicated.
      await inviteMember({ email, role });
      toast.success({ title: "Invite re-sent", description: `Fresh link emailed to ${email}.` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not re-send invite.";
      toast.error({ title: "Re-send failed", description: msg });
    } finally {
      setSubmitting(false);
    }
    void inviteId;
  }

  async function handleRevoke(inviteId: string, email: string) {
    try {
      await revokeInvite(inviteId);
      toast.info({ title: "Invite revoked", description: `${email} can no longer accept this invite.` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not revoke invite.";
      toast.error({ title: "Revoke failed", description: msg });
    }
  }

  function handleRoleChange(memberId: string, role: MemberRole) {
    updateMemberRole(memberId, role);
    const member = members.find((m) => m.id === memberId);
    toast.info({ title: "Role updated", description: `${member?.displayName ?? member?.email ?? "Member"} is now ${role}.` });
  }

  function handleRemove(memberId: string) {
    removeMember(memberId);
    const member = members.find((m) => m.id === memberId);
    toast.error({ title: "Member removed", description: `${member?.displayName ?? member?.email ?? "Member"} has been removed.` });
    setConfirmRemove(null);
  }

  const ownerCount = wsMembers.filter((m) => m.role === "owner").length;

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Settings", to: "/app/settings" },
          { label: "Team", current: true },
        ]}
      />

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[760px]">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-[18px] font-semibold text-neutral-900">Team</h1>
              <p className="mt-0.5 text-[13px] text-neutral-500">
                {ws?.name} · {wsMembers.length} member{wsMembers.length === 1 ? "" : "s"}
              </p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setShowInvite(true)}
                className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                Invite
              </button>
            )}
          </div>

          {showInvite && (
            <form
              onSubmit={handleInvite}
              className="mb-6 rounded-2xl border border-neutral-200 bg-white p-4"
            >
              <div className="mb-3 grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                    Email
                  </label>
                  <input
                    autoFocus
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@company.com"
                    className="w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] placeholder:text-neutral-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                    Role
                  </label>
                  <Select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                    className="w-full rounded-lg px-3 py-1.5 text-[13px]"
                  >
                    <option value="admin">Admin</option>
                    <option value="member">Member</option>
                    <option value="viewer">Viewer</option>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-neutral-900 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  {submitting ? "Sending…" : "Send invite"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className="text-[12.5px] text-neutral-500 hover:text-neutral-900"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {isAdmin && wsInvites.length > 0 && (
            <div className="mb-6">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                <Clock className="h-3 w-3" strokeWidth={2} />
                Pending invites
              </div>
              <div className="rounded-2xl border border-neutral-200 bg-white">
                {wsInvites.map((inv, i) => {
                  const expired = inv.expiresAt < Date.now();
                  return (
                    <div
                      key={inv.id}
                      className={`flex items-center gap-3 px-5 py-3 ${
                        i < wsInvites.length - 1 ? "border-b border-neutral-100" : ""
                      }`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                        <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-neutral-900">
                          {inv.email}
                        </div>
                        <div className="text-[12px] text-neutral-500">
                          Invited as {inv.role} ·{" "}
                          {expired ? (
                            <span className="text-rose-600">Expired</span>
                          ) : (
                            <>Expires {new Date(inv.expiresAt).toLocaleDateString()}</>
                          )}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ${roleColors[inv.role]}`}
                      >
                        {inv.role.charAt(0).toUpperCase() + inv.role.slice(1)}
                      </span>
                      <button
                        onClick={() => handleResend(inv.id, inv.email, inv.role)}
                        disabled={submitting}
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-50"
                        title="Re-send invite email"
                      >
                        <Send className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                      <button
                        onClick={() => handleRevoke(inv.id, inv.email)}
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Revoke invite"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-neutral-200 bg-white">
            {wsMembers.map((m, i) => {
              const RoleIcon = roleIcons[m.role];
              const isMe = m.userId === currentUserId;
              const isLastOwner = m.role === "owner" && ownerCount <= 1;
              // Only admins/owners can change roles. RLS enforces this server-
              // side regardless, but the UI shouldn't suggest non-admins can.
              const canChangeRole = isAdmin;
              const canRemove = isMe ? !isLastOwner : isAdmin;

              return (
                <div
                  key={m.id}
                  className={`flex items-center gap-3 px-5 py-3.5 ${
                    i < wsMembers.length - 1 ? "border-b border-neutral-100" : ""
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-rose-400 text-[11px] font-semibold text-white">
                    {(m.displayName?.[0] ?? m.email?.[0] ?? "?").toUpperCase()}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-medium text-neutral-900">
                        {m.displayName || m.email}
                      </span>
                      {isMe && (
                        <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-500">
                          You
                        </span>
                      )}
                    </div>
                    {m.displayName && (
                      <div className="truncate text-[12px] text-neutral-500">{m.email}</div>
                    )}
                  </div>

                  {canChangeRole && !(isMe && isLastOwner) ? (
                    <Select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.id, e.target.value as MemberRole)}
                      className="rounded-lg px-2 py-1 text-[11.5px] font-medium"
                    >
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                      <option value="viewer">Viewer</option>
                    </Select>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ${roleColors[m.role]}`}
                      >
                        <RoleIcon className="h-3 w-3" strokeWidth={2} />
                        {m.role.charAt(0).toUpperCase() + m.role.slice(1)}
                      </span>
                      {isMe && isLastOwner && (
                        <span className="hidden sm:inline text-[10.5px] text-neutral-400">
                          · Assign another owner first
                        </span>
                      )}
                    </div>
                  )}

                  {canRemove && (
                    <div className="relative">
                      {confirmRemove === m.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleRemove(m.id)}
                            className="rounded-md bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Remove
                          </button>
                          <button
                            onClick={() => setConfirmRemove(null)}
                            className="text-[11px] text-neutral-500 hover:text-neutral-900"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmRemove(m.id)}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                          title={`Remove ${m.displayName || m.email}`}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {wsMembers.length === 0 && (
            <div className="rounded-2xl border border-dashed border-neutral-200 px-6 py-10 text-center">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                <Mail className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="text-[13px] font-medium text-neutral-900">No team members yet</p>
              <p className="mt-1 text-[12px] text-neutral-500">
                Invite people to collaborate on this workspace.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
