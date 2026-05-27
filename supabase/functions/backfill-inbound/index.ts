// One-off maintenance: re-fetch bodies for inbound emails that were stored
// with a null body (they were fetched from the wrong Resend endpoint before
// the receiving-endpoint fix).
//
// Two modes, combined in one run:
//   1. Explicit `items: [{ inboundId, emailId }]` — for legacy rows that
//      predate the resend_email_id column (we can't infer their email_id).
//   2. Auto-scan — any inbound_emails row with no body but a known
//      resend_email_id gets re-fetched.
//
// Protected by INTERNAL_INVOKE_TOKEN (same shared secret send-email uses) so
// it isn't publicly callable. Deploy, invoke once, then it can be removed.

import {
  CORS_HEADERS,
  adminClient,
  jsonResponse,
} from "../_shared/auth.ts";

const RESEND_API = "https://api.resend.com";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const INTERNAL_INVOKE_TOKEN = Deno.env.get("INTERNAL_INVOKE_TOKEN");

interface BackfillItem {
  inboundId: string;
  emailId: string;
}

interface Payload {
  items?: BackfillItem[];
}

async function fetchBody(emailId: string): Promise<{ html: string | null; text: string | null } | null> {
  const res = await fetch(`${RESEND_API}/emails/receiving/${emailId}`, {
    headers: { Authorization: `Bearer ${RESEND_API_KEY}` },
  });
  if (!res.ok) {
    console.error(`receiving.get failed for ${emailId}: HTTP ${res.status}`);
    return null;
  }
  const data = await res.json();
  return { html: data.html ?? null, text: data.text ?? null };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  if (!RESEND_API_KEY) return jsonResponse({ ok: false, reason: "RESEND_API_KEY not configured" }, 500);
  if (!INTERNAL_INVOKE_TOKEN) {
    return jsonResponse({ ok: false, reason: "INTERNAL_INVOKE_TOKEN not configured" }, 500);
  }
  if (req.headers.get("x-internal-token") !== INTERNAL_INVOKE_TOKEN) {
    return jsonResponse({ ok: false, reason: "forbidden" }, 403);
  }

  let payload: Payload = {};
  try {
    payload = (await req.json()) as Payload;
  } catch {
    // Empty body is fine — means "auto-scan only".
  }

  const db = adminClient();

  // Build the work list: explicit items first, then auto-scanned rows.
  const work: BackfillItem[] = [...(payload.items ?? [])];

  const { data: scanRows } = await db
    .from("inbound_emails")
    .select("id, resend_email_id")
    .is("body_html", null)
    .is("body_text", null)
    .not("resend_email_id", "is", null);
  for (const row of scanRows ?? []) {
    if (row.resend_email_id && !work.some((w) => w.inboundId === row.id)) {
      work.push({ inboundId: row.id, emailId: row.resend_email_id });
    }
  }

  let updated = 0;
  const failures: Array<{ inboundId: string; reason: string }> = [];

  for (const item of work) {
    const body = await fetchBody(item.emailId);
    if (!body) {
      failures.push({ inboundId: item.inboundId, reason: "fetch failed" });
      continue;
    }
    const { error } = await db
      .from("inbound_emails")
      .update({
        body_html: body.html,
        body_text: body.text,
        // Backfill the id too, so a future scan is self-sufficient.
        resend_email_id: item.emailId,
      })
      .eq("id", item.inboundId);
    if (error) {
      failures.push({ inboundId: item.inboundId, reason: error.message });
      continue;
    }
    updated++;
  }

  return jsonResponse({ ok: true, attempted: work.length, updated, failures });
});
