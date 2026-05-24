// Create a workspace + owner membership on behalf of the caller.
//
// Why this exists: the browser-side direct INSERT into `workspaces` requires
// the caller's JWT to be attached to the supabase-js client when the request
// fires. On magic-link sign-in the supabase-js auto-session-restore can race
// the React render that issues the insert, producing an unauthenticated POST
// → PostgREST rejects with `auth.uid() is null` (42501). Doing the insert
// here with the service role removes that timing problem entirely while still
// enforcing authz: we verify the caller's JWT explicitly before writing, and
// we ignore any `userId` the client tries to set — only the JWT subject is
// trusted as the workspace owner.
//
// Important: the schema's workspaces_auto_owner trigger uses auth.uid(),
// which is NULL inside a service-role context, so the trigger's guard
// (`if auth.uid() is not null then`) means it won't create the membership
// row when this function inserts. We therefore insert the membership row
// here explicitly.

import {
  CORS_HEADERS,
  adminClient,
  getCallerUserId,
  jsonResponse,
} from "../_shared/auth.ts";

interface CreateWorkspacePayload {
  id?: string;
  name: string;
  slug: string;
  timezone?: string;
  // userId is accepted for forward-compat but ignored; we always use the JWT.
  userId?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  const callerId = await getCallerUserId(req);
  if (!callerId) return jsonResponse({ ok: false, reason: "unauthorized" }, 401);

  let payload: CreateWorkspacePayload;
  try {
    payload = (await req.json()) as CreateWorkspacePayload;
  } catch {
    return jsonResponse({ ok: false, reason: "Invalid JSON body" }, 400);
  }
  const name = payload.name?.trim();
  const slug = payload.slug?.trim();
  if (!name || !slug) {
    return jsonResponse({ ok: false, reason: "name and slug required" }, 400);
  }

  const db = adminClient();

  // One workspace per user — onboarding is a one-shot. Subsequent calls
  // should hydrate, not recreate.
  const { data: existingMembership, error: memCheckErr } = await db
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", callerId)
    .limit(1);
  if (memCheckErr) {
    return jsonResponse({ ok: false, reason: memCheckErr.message }, 500);
  }
  if (existingMembership && existingMembership.length > 0) {
    return jsonResponse(
      { ok: false, reason: "user already belongs to a workspace" },
      409,
    );
  }

  // Insert the workspace row.
  const wsId = payload.id ?? crypto.randomUUID();
  const { data: wsRow, error: wsErr } = await db
    .from("workspaces")
    .insert({
      id: wsId,
      name,
      slug,
      timezone: payload.timezone ?? "UTC",
      created_by: callerId,
    })
    .select()
    .single();
  if (wsErr || !wsRow) {
    return jsonResponse(
      { ok: false, reason: wsErr?.message ?? "workspace insert failed" },
      500,
    );
  }

  // Membership row. Use upsert against the (workspace_id, user_id) unique
  // constraint so we're idempotent if anything inserts it first.
  const { error: memErr } = await db
    .from("workspace_members")
    .upsert(
      { workspace_id: wsRow.id, user_id: callerId, role: "owner" },
      { onConflict: "workspace_id,user_id" },
    );
  if (memErr) {
    // Roll back the workspace to keep state consistent. Not transactional
    // across PostgREST calls; best-effort.
    await db.from("workspaces").delete().eq("id", wsRow.id);
    return jsonResponse({ ok: false, reason: memErr.message }, 500);
  }

  return jsonResponse({ ok: true, workspace: wsRow });
});
