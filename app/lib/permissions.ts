// Role-based UI gating for the active workspace.
//
// The DB enforces tenancy via RLS, so the worst a viewer can do by poking
// at the UI is hit an error toast. These helpers exist to keep them from
// seeing write affordances at all — fewer "click → error" loops, and a
// clearer signal of what their role lets them do.
//
//   owner / admin  → manage   (everything, including team + workspace)
//   member         → edit     (compose, projects, contacts, templates, etc.)
//   viewer         → read     (no write affordances)

import { useStore } from "./store";
import type { MemberRole } from "./types";

export function useCurrentRole(): MemberRole | undefined {
  return useStore((s) => s.currentMember()?.role);
}

/** True for owner/admin. Use for team management, workspace settings, etc. */
export function useCanManage(): boolean {
  const role = useCurrentRole();
  return role === "owner" || role === "admin";
}

/** True for anyone except viewers. Use to gate any write affordance. */
export function useCanEdit(): boolean {
  const role = useCurrentRole();
  if (!role) return false;
  return role !== "viewer";
}
