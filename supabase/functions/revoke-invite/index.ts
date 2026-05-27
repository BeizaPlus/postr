// Revoke a pending workspace invite. Caller must be admin/owner of the
// invite's workspace. Acting via service role so we can delete even if the
// admin doesn't have a SELECT row visible (shouldn't happen, but cheap).

import {
  CORS_HEADERS,
  adminClient,
  getCallerUserId,
  jsonResponse,
} from "../_shared/auth.ts";

interface RevokePayload {
  inviteId: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  let payload: RevokePayload;
  try {
    payload = (await req.json()) as RevokePayload;
  } catch {
    return jsonResponse({ ok: false, reason: "Invalid JSON body" }, 400);
  }
  const inviteId = (payload.inviteId ?? "").trim();
  if (!inviteId) return jsonResponse({ ok: false, reason: "inviteId required" }, 400);

  const callerId = await getCallerUserId(req);
  if (!callerId) return jsonResponse({ ok: false, reason: "unauthorized" }, 401);

  const db = adminClient();

  const { data: invite } = await db
    .from("workspace_invites")
    .select("workspace_id")
    .eq("id", inviteId)
    .maybeSingle();
  if (!invite) return jsonResponse({ ok: false, reason: "invite not found" }, 404);

  const { data: callerMember } = await db
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", invite.workspace_id)
    .eq("user_id", callerId)
    .maybeSingle();
  if (!callerMember || !["owner", "admin"].includes(callerMember.role)) {
    return jsonResponse({ ok: false, reason: "forbidden" }, 403);
  }

  const { error } = await db.from("workspace_invites").delete().eq("id", inviteId);
  if (error) return jsonResponse({ ok: false, reason: error.message }, 500);

  return jsonResponse({ ok: true });
});
