import { Resend } from "https://esm.sh/resend@4";
import {
  CORS_HEADERS,
  adminClient,
  getCallerUserId,
  isWorkspaceMember,
  jsonResponse,
} from "../_shared/auth.ts";

interface SendEmailPayload {
  email_id: string;
}

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

// Internal callers (drain-queue, retries from other edge functions) use this
// token in an `x-internal-token` header. The token must be a strong random
// value set via `supabase secrets set INTERNAL_INVOKE_TOKEN=...`. Without it
// the function is reachable only by an authenticated workspace member.
const INTERNAL_INVOKE_TOKEN = Deno.env.get("INTERNAL_INVOKE_TOKEN");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  if (!RESEND_API_KEY) return jsonResponse({ ok: false, reason: "RESEND_API_KEY not configured" }, 500);

  let payload: SendEmailPayload;
  try {
    payload = (await req.json()) as SendEmailPayload;
  } catch {
    return jsonResponse({ ok: false, reason: "Invalid JSON body" }, 400);
  }
  const { email_id } = payload;
  if (!email_id) return jsonResponse({ ok: false, reason: "email_id required" }, 400);

  const db = adminClient();

  // Authz: either a valid internal token (cron / drain-queue) OR a real user
  // who is a member of the email's workspace.
  const internalHeader = req.headers.get("x-internal-token");
  const isInternal =
    !!INTERNAL_INVOKE_TOKEN && internalHeader === INTERNAL_INVOKE_TOKEN;

  // Load the email first so we know the workspace to check membership against.
  const { data: email, error: emailErr } = await db
    .from("emails")
    .select("id, workspace_id, sender_id, recipient, subject, body, status")
    .eq("id", email_id)
    .single();
  if (emailErr || !email) return jsonResponse({ ok: false, reason: "email not found" }, 404);

  if (!isInternal) {
    const callerId = await getCallerUserId(req);
    if (!callerId) return jsonResponse({ ok: false, reason: "unauthorized" }, 401);
    const isMember = await isWorkspaceMember(db, email.workspace_id, callerId);
    if (!isMember) return jsonResponse({ ok: false, reason: "forbidden" }, 403);
  }

  // Atomic claim: only transition into 'sending' if status is currently a
  // pre-send state. Returns 0 rows if another invocation already claimed it.
  const { data: claimed, error: claimErr } = await db
    .from("emails")
    .update({ status: "sending" })
    .eq("id", email_id)
    .in("status", ["draft", "queued", "scheduled", "failed"])
    .select("id");
  if (claimErr) return jsonResponse({ ok: false, reason: claimErr.message }, 500);
  if (!claimed || claimed.length === 0) {
    // Already being sent, or already sent. Be idempotent.
    return jsonResponse({ ok: true, idempotent: true, status: email.status });
  }

  // Resolve sender + domain after the claim so a duplicate caller does the
  // minimum work before bailing out.
  const { data: sender, error: senderErr } = await db
    .from("senders")
    .select("from_name, from_local_part, reply_to, resend_domain_id")
    .eq("id", email.sender_id)
    .single();
  if (senderErr || !sender) {
    await db.from("emails")
      .update({ status: "failed", failure_reason: "sender not found" })
      .eq("id", email_id);
    return jsonResponse({ ok: false, reason: "sender not found" }, 412);
  }

  const { data: domainRow } = await db
    .from("resend_domains")
    .select("name, status")
    .eq("id", sender.resend_domain_id)
    .maybeSingle();
  if (!domainRow) {
    await db.from("emails")
      .update({ status: "failed", failure_reason: "sender domain not found" })
      .eq("id", email_id);
    return jsonResponse({ ok: false, reason: "sender domain not found" }, 412);
  }
  if (domainRow.status !== "verified") {
    await db.from("emails")
      .update({ status: "failed", failure_reason: `domain not verified (${domainRow.status})` })
      .eq("id", email_id);
    return jsonResponse({ ok: false, reason: "domain not verified" }, 412);
  }

  const fromEmail = `${sender.from_local_part}@${domainRow.name}`;
  const resend = new Resend(RESEND_API_KEY);

  // Strip HTML tags for the plain-text fallback
  const textBody = email.body
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Fetch attachments from the separate attachments table, then download
  // the binary from the email-attachments Storage bucket and base64-encode
  // it for Resend. Service role bypasses RLS on the bucket.
  const { data: attachmentRows } = await db
    .from("attachments")
    .select("name, content_type, storage_path")
    .eq("email_id", email_id);

  const attachments: Array<{ filename: string; content: string; contentType?: string }> = [];
  for (const a of attachmentRows ?? []) {
    if (!a.storage_path) continue;
    const { data: blob, error: dlErr } = await db.storage
      .from("email-attachments")
      .download(a.storage_path);
    if (dlErr || !blob) {
      console.error(`failed to download attachment ${a.storage_path}:`, dlErr);
      continue;
    }
    const buf = new Uint8Array(await blob.arrayBuffer());
    // base64-encode without exceeding the call-stack limit on big files
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) {
      bin += String.fromCharCode(...buf.subarray(i, i + chunk));
    }
    attachments.push({
      filename: a.name,
      content: btoa(bin),
      contentType: a.content_type ?? undefined,
    });
  }

  const { data: resendData, error: sendErr } = await resend.emails.send({
    from: `${sender.from_name} <${fromEmail}>`,
    to: [email.recipient],
    replyTo: sender.reply_to ?? undefined,
    subject: email.subject,
    html: email.body || undefined,
    text: textBody || undefined,
    attachments: attachments.length > 0 ? attachments : undefined,
  });

  if (sendErr || !resendData) {
    const reason = (sendErr?.message ?? "unknown send error").slice(0, 500);
    const { error: updateErr } = await db
      .from("emails")
      .update({ status: "failed", failure_reason: reason })
      .eq("id", email_id);
    if (updateErr) console.error("failed to record send failure", updateErr);
    return jsonResponse({ ok: false, reason }, 502);
  }

  const { error: sentErr } = await db
    .from("emails")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      resend_message_id: resendData.id,
      failure_reason: null,
    })
    .eq("id", email_id);
  if (sentErr) console.error("failed to mark sent", sentErr);

  return jsonResponse({ ok: true, resend_id: resendData.id });
});
