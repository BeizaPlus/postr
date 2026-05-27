// Redeem a workspace invite token.
//
// Called by the /invite/accept page after the user has signed in. We
// validate the token, insert the membership row with the stored role, mark
// the invite as accepted, and return the workspace id so the client can
// switch context. Running as service role bypasses RLS so we can perform
// the insert even though the user isn't yet a member.

import {
  CORS_HEADERS,
  adminClient,
  getCallerUserId,
  jsonResponse,
} from "../_shared/auth.ts";

interface RedeemPayload {
  token: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  let payload: RedeemPayload;
  try {
    payload = (await req.json()) as RedeemPayload;
  } catch {
    return jsonResponse({ ok: false, reason: "Invalid JSON body" }, 400);
  }
  const token = (payload.token ?? "").trim();
  if (!token) return jsonResponse({ ok: false, reason: "token required" }, 400);

  const callerId = await getCallerUserId(req);
  if (!callerId) return jsonResponse({ ok: false, reason: "unauthorized" }, 401);

  const db = adminClient();

  const { data: invite, error: inviteErr } = await db
    .from("workspace_invites")
    .select("id, workspace_id, role, email, expires_at, accepted_at")
    .eq("token", token)
    .maybeSingle();
  if (inviteErr) return jsonResponse({ ok: false, reason: inviteErr.message }, 500);
  if (!invite) return jsonResponse({ ok: false, reason: "invite not found" }, 404);
  if (invite.accepted_at) {
    return jsonResponse({ ok: false, reason: "invite already used" }, 409);
  }
  if (new Date(invite.expires_at).getTime() < Date.now()) {
    return jsonResponse({ ok: false, reason: "invite expired" }, 410);
  }

  // The invite is bound to a specific email. Since the auth link we send is
  // single-use and email-bound, the authenticated caller's email must match
  // the invited address — this stops a forwarded link from being claimed by
  // someone else. Compared case-insensitively.
  const { data: caller } = await db.auth.admin.getUserById(callerId);
  const callerEmail = caller?.user?.email?.toLowerCase() ?? "";
  if (callerEmail !== invite.email.toLowerCase()) {
    return jsonResponse({ ok: false, reason: "invite was issued to a different email" }, 403);
  }

  // Idempotent membership insert: if the user is already a member for some
  // other reason (e.g. they joined out-of-band), don't error — just consume
  // the invite. We use the workspace_members unique (workspace_id, user_id).
  const { error: memberErr } = await db
    .from("workspace_members")
    .upsert(
      { workspace_id: invite.workspace_id, user_id: callerId, role: invite.role },
      { onConflict: "workspace_id,user_id", ignoreDuplicates: false },
    );
  if (memberErr) return jsonResponse({ ok: false, reason: memberErr.message }, 500);

  const { error: acceptErr } = await db
    .from("workspace_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);
  if (acceptErr) return jsonResponse({ ok: false, reason: acceptErr.message }, 500);

  return jsonResponse({
    ok: true,
    workspaceId: invite.workspace_id,
    role: invite.role,
  });
});
