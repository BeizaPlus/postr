// Invite a teammate to a workspace.
//
// Caller must be an owner/admin of the target workspace. We create a
// workspace_invites row with a random token, then deliver an accept-link
// email via Resend. The recipient clicks the link, signs in (or signs up)
// via Supabase Auth, and the `/invite/accept` page calls redeem-invite to
// finish the join.

import { Resend } from "https://esm.sh/resend@4";
import {
  CORS_HEADERS,
  adminClient,
  getCallerUserId,
  jsonResponse,
} from "../_shared/auth.ts";

interface InvitePayload {
  workspaceId: string;
  email: string;
  role?: "admin" | "member" | "viewer";
}

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
// Public site URL used to build the accept link. Falls back to localhost so
// local development still produces a working link.
const APP_URL = Deno.env.get("APP_URL") ?? "http://localhost:5173";
const INVITE_TTL_DAYS = 14;

function generateToken(): string {
  // 32 bytes → 43-char base64url. Plenty for an opaque invite token.
  const buf = new Uint8Array(32);
  crypto.getRandomValues(buf);
  return btoa(String.fromCharCode(...buf))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  if (!RESEND_API_KEY) return jsonResponse({ ok: false, reason: "RESEND_API_KEY not configured" }, 500);

  let payload: InvitePayload;
  try {
    payload = (await req.json()) as InvitePayload;
  } catch {
    return jsonResponse({ ok: false, reason: "Invalid JSON body" }, 400);
  }
  const workspaceId = payload.workspaceId;
  const email = (payload.email ?? "").trim().toLowerCase();
  const role = payload.role ?? "member";
  if (!workspaceId) return jsonResponse({ ok: false, reason: "workspaceId required" }, 400);
  if (!email || !email.includes("@")) {
    return jsonResponse({ ok: false, reason: "valid email required" }, 400);
  }
  if (!["admin", "member", "viewer"].includes(role)) {
    return jsonResponse({ ok: false, reason: "invalid role" }, 400);
  }

  const callerId = await getCallerUserId(req);
  if (!callerId) return jsonResponse({ ok: false, reason: "unauthorized" }, 401);

  const db = adminClient();

  // Authz: caller must be owner or admin of this workspace. We check role
  // explicitly (isWorkspaceMember is too permissive — viewers must not invite).
  const { data: callerMember } = await db
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", callerId)
    .maybeSingle();
  if (!callerMember || !["owner", "admin"].includes(callerMember.role)) {
    return jsonResponse({ ok: false, reason: "forbidden" }, 403);
  }

  // Block inviting someone who's already a member. We look up by email via
  // auth.users since workspace_members keys on user_id.
  const { data: existingUser } = await db.auth.admin
    .listUsers({ page: 1, perPage: 200 })
    .then((r) => ({ data: r.data?.users?.find((u) => u.email?.toLowerCase() === email) ?? null }))
    .catch(() => ({ data: null }));
  if (existingUser) {
    const { data: existingMember } = await db
      .from("workspace_members")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", existingUser.id)
      .maybeSingle();
    if (existingMember) {
      return jsonResponse({ ok: false, reason: "already a member" }, 409);
    }
  }

  // Reuse an existing open invite if one exists for this (workspace, email).
  // We refresh the token + expiry and re-send the email so admins clicking
  // "Invite" twice doesn't error.
  const { data: existingInvite } = await db
    .from("workspace_invites")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("email", email)
    .is("accepted_at", null)
    .maybeSingle();

  const token = generateToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 3600 * 1000).toISOString();

  let inviteId: string;
  if (existingInvite) {
    const { data, error } = await db
      .from("workspace_invites")
      .update({ token, role, invited_by: callerId, expires_at: expiresAt })
      .eq("id", existingInvite.id)
      .select("id")
      .single();
    if (error || !data) return jsonResponse({ ok: false, reason: error?.message ?? "update failed" }, 500);
    inviteId = data.id;
  } else {
    const { data, error } = await db
      .from("workspace_invites")
      .insert({
        workspace_id: workspaceId,
        email,
        role,
        token,
        invited_by: callerId,
        expires_at: expiresAt,
      })
      .select("id")
      .single();
    if (error || !data) return jsonResponse({ ok: false, reason: error?.message ?? "insert failed" }, 500);
    inviteId = data.id;
  }

  // Workspace name + inviter info for the email body.
  const [{ data: workspace }, { data: inviter }] = await Promise.all([
    db.from("workspaces").select("name").eq("id", workspaceId).single(),
    db.auth.admin.getUserById(callerId).then((r) => ({ data: r.data?.user ?? null })),
  ]);

  // Pick a from-address from the workspace's verified domains. We use
  // `postr@<domain>` which is unlikely to collide with a real mailbox.
  // If no verified domain is available, fall back to Resend's test sender,
  // which is fine for dev — admins should connect a domain for production.
  const { data: verifiedDomains } = await db
    .from("resend_domains")
    .select("name")
    .eq("workspace_id", workspaceId)
    .eq("status", "verified")
    .limit(1);
  const fromDomain = verifiedDomains?.[0]?.name;
  const fromAddress = fromDomain ? `postr@${fromDomain}` : "onboarding@resend.dev";

  // Where the invitee lands after the auth link verifies. Carries our own
  // invite token so the accept page knows which workspace/role to redeem.
  const acceptUrl = `${APP_URL}/invite/accept?token=${encodeURIComponent(token)}`;

  // Mint a Supabase auth link so a single click both signs the invitee in
  // AND drops them on the accept page — no second "request a magic link"
  // round trip. New users get an `invite` link (creates the account in an
  // invited state); existing users get a `magiclink`. If link generation
  // fails for any reason we fall back to the plain accept URL, which still
  // works via the /login path — invites should never hard-fail on this.
  let buttonUrl = acceptUrl;
  try {
    const { data: linkData, error: linkErr } = await db.auth.admin.generateLink({
      type: existingUser ? "magiclink" : "invite",
      email,
      options: { redirectTo: acceptUrl },
    });
    if (!linkErr && linkData?.properties?.action_link) {
      buttonUrl = linkData.properties.action_link;
    } else if (linkErr) {
      console.warn("generateLink failed, falling back to plain accept URL:", linkErr.message);
    }
  } catch (e) {
    console.warn("generateLink threw, falling back to plain accept URL:", e);
  }

  const workspaceName = workspace?.name ?? "a workspace";
  const inviterName =
    (inviter?.user_metadata?.display_name as string | undefined) ?? inviter?.email ?? "A teammate";

  const subject = `You're invited to join ${workspaceName} on Postr`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; color: #171717;">
      <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px;">Join ${escapeHtml(workspaceName)}</h1>
      <p style="font-size: 14px; line-height: 1.55; color: #525252; margin: 0 0 20px;">
        ${escapeHtml(inviterName)} invited you to collaborate as <strong>${escapeHtml(role)}</strong>.
      </p>
      <p style="margin: 0 0 28px;">
        <a href="${buttonUrl}" style="display: inline-block; background: #171717; color: #fff; text-decoration: none; padding: 10px 18px; border-radius: 10px; font-size: 14px; font-weight: 500;">Accept invite</a>
      </p>
      <p style="font-size: 12px; color: #a3a3a3; margin: 0 0 4px;">Or open this link in your browser:</p>
      <p style="font-size: 12px; color: #525252; word-break: break-all; margin: 0 0 24px;">${buttonUrl}</p>
      <p style="font-size: 12px; color: #a3a3a3; margin: 0;">
        This invite expires in ${INVITE_TTL_DAYS} days. If you didn't expect it, you can ignore this email.
      </p>
    </div>
  `;
  const text =
    `${inviterName} invited you to join ${workspaceName} on Postr as ${role}.\n\n` +
    `Accept: ${buttonUrl}\n\nThis invite expires in ${INVITE_TTL_DAYS} days.`;

  try {
    const resend = new Resend(RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: email,
      subject,
      html,
      text,
    });
    if (error) {
      // The invite row exists even if the email failed — admins can re-send.
      return jsonResponse(
        { ok: false, inviteId, reason: `email send failed: ${error.message}` },
        502,
      );
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return jsonResponse({ ok: false, inviteId, reason: msg }, 502);
  }

  return jsonResponse({ ok: true, inviteId, expiresAt });
});
