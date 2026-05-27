import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Webhook } from "https://esm.sh/svix@1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("RESEND_WEBHOOK_SECRET");
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const RESEND_API = "https://api.resend.com";

const STATUS_MAP: Record<string, string> = {
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "complained",
};

interface InboundEvent {
  type: "email.received";
  created_at: string;
  data: {
    email_id: string;
    created_at: string;
    from: string;
    to: string[];
    bcc: string[];
    cc: string[];
    message_id: string;
    subject?: string;
    attachments?: Array<{
      id: string;
      filename: string;
      content_type: string;
      content_disposition: string;
      content_id?: string;
    }>;
  };
}

interface InboundAttachmentRow {
  id: string;
  inbound_email_id: string;
  name: string;
  size: number;
  content_type: string | null;
  storage_path: string;
}

interface StatusEvent {
  type: "email.delivered" | "email.bounced" | "email.complained";
  data: { email_id?: string };
}

// Terminal states we refuse to downgrade from. e.g. once 'bounced' or
// 'complained' is recorded, a stale 'delivered' webhook can't quietly
// overwrite the failure state.
const TERMINAL_NEGATIVE = new Set(["bounced", "complained", "failed"]);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  if (!WEBHOOK_SECRET) {
    return new Response("Webhook secret not configured", { status: 500 });
  }

  const wh = new Webhook(WEBHOOK_SECRET);
  const body = await req.text();
  let event: { type: string; data: Record<string, unknown> };

  try {
    event = wh.verify(body, {
      "svix-id": req.headers.get("svix-id") ?? "",
      "svix-signature": req.headers.get("svix-signature") ?? "",
      "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
    }) as typeof event;
  } catch {
    return new Response("Invalid signature", { status: 401 });
  }

  if (event.type === "email.received") {
    const ev = event as InboundEvent;
    const { data } = ev;
    const toEmail = data.to?.[0] ?? "";
    if (!toEmail) {
      return new Response(JSON.stringify({ ok: false, reason: "no recipient" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const domainName = toEmail.split("@")[1]?.toLowerCase();
    if (!domainName) {
      return new Response(JSON.stringify({ ok: false, reason: "invalid recipient" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE);

    const { data: domain } = await db
      .from("resend_domains")
      .select("id, workspace_id")
      .eq("name", domainName)
      .maybeSingle();

    if (!domain) {
      return new Response(JSON.stringify({ ok: false, reason: "domain not found" }), {
        status: 202,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Fetch the actual email content from Resend API (webhook only has metadata)
    let bodyHtml: string | null = null;
    let bodyText: string | null = null;
    let fromName: string | null = null;

    if (RESEND_API_KEY && data.email_id) {
      try {
        // Inbound bodies live behind the *receiving* endpoint. The plain
        // /emails/{id} route is for outbound sent mail and returns no body
        // for a received message — which is why the inbox showed blank.
        const res = await fetch(`${RESEND_API}/emails/receiving/${data.email_id}`, {
          headers: { Authorization: `Bearer ${RESEND_API_KEY}` },
        });
        if (res.ok) {
          const emailData = await res.json();
          bodyHtml = emailData.html ?? null;
          bodyText = emailData.text ?? null;
        } else {
          console.error(`receiving.get failed for ${data.email_id}: HTTP ${res.status}`);
        }
      } catch {
        console.error("Failed to fetch email content from Resend");
      }
    }

    // Parse from name from the "Name <email>" format
    const fromMatch = data.from?.match(/^"?([^"<]+)"?\s*</);
    if (fromMatch) fromName = fromMatch[1].trim();

    const id = crypto.randomUUID();
    const { error } = await db.from("inbound_emails").insert({
      id,
      workspace_id: domain.workspace_id,
      domain_id: domain.id,
      from_email: data.from ?? "",
      from_name: fromName,
      to_email: toEmail,
      subject: data.subject ?? "",
      body_html: bodyHtml,
      body_text: bodyText,
      message_id: data.message_id ?? null,
      resend_email_id: data.email_id ?? null,
      read: false,
      received_at: ev.created_at ?? new Date().toISOString(),
    });

    if (error) {
      console.error("Failed to insert inbound email:", error);
      return new Response(JSON.stringify({ ok: false, reason: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Persist attachments to the inbound-attachments Storage bucket. Resend's
    // download_url is signed and short-lived (1h), so we copy the binary into
    // our own bucket and store the bucket path. The path layout
    // `<inbound_email_id>/<attachment_id>` matches the RLS policy.
    const attachmentRows: InboundAttachmentRow[] = [];
    let resendAttList: Array<{
      id: string;
      filename: string;
      content_type: string;
      download_url: string;
      expires_at: string;
    }> = [];

    if ((data.attachments ?? []).length > 0 && RESEND_API_KEY && data.email_id) {
      try {
        const res = await fetch(
          `${RESEND_API}/emails/receiving/${data.email_id}/attachments`,
          { headers: { Authorization: `Bearer ${RESEND_API_KEY}` } },
        );
        if (res.ok) {
          const json = await res.json();
          // The API returns { data: [...] }; tolerate a bare array too.
          resendAttList = Array.isArray(json) ? json : (json.data ?? []);
        } else {
          console.error(`receiving.attachments failed for ${data.email_id}: HTTP ${res.status}`);
        }
      } catch {
        console.error("Failed to fetch attachment urls from Resend");
      }
    }

    for (const att of data.attachments ?? []) {
      const attId = crypto.randomUUID();
      const storagePath = `${id}/${attId}`;
      let size = 0;

      const match = resendAttList.find((a) => a.id === att.id);
      if (match?.download_url) {
        try {
          const dl = await fetch(match.download_url);
          if (dl.ok) {
            const buf = new Uint8Array(await dl.arrayBuffer());
            size = buf.byteLength;
            const { error: upErr } = await db.storage
              .from("inbound-attachments")
              .upload(storagePath, buf, {
                contentType: att.content_type ?? "application/octet-stream",
                upsert: false,
              });
            if (upErr) console.error(`failed to upload inbound attachment ${att.id}:`, upErr);
          } else {
            console.error(`failed to download inbound attachment ${att.id}: HTTP ${dl.status}`);
          }
        } catch (e) {
          console.error(`exception downloading inbound attachment ${att.id}:`, e);
        }
      }

      attachmentRows.push({
        id: attId,
        inbound_email_id: id,
        name: att.filename,
        size,
        content_type: att.content_type ?? null,
        storage_path: storagePath,
      });
    }

    if (attachmentRows.length > 0) {
      const { error: attErr } = await db
        .from("inbound_attachments")
        .insert(attachmentRows as any);
      if (attErr) console.error("Failed to insert attachments metadata:", attErr);
    }

    return new Response(JSON.stringify({ ok: true, id }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const newStatus = STATUS_MAP[event.type];
  if (!newStatus || !(event as StatusEvent).data.email_id) {
    return new Response(JSON.stringify({ ok: true, ignored: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE);
  const statusEv = event as StatusEvent;

  const { data: existing } = await db
    .from("emails")
    .select("status")
    .eq("resend_message_id", statusEv.data.email_id)
    .maybeSingle();

  if (!existing) {
    return new Response("email not yet written", { status: 202 });
  }

  if (existing.status === newStatus) {
    return new Response(JSON.stringify({ ok: true, idempotent: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  if (TERMINAL_NEGATIVE.has(existing.status) && newStatus === "delivered") {
    return new Response(JSON.stringify({ ok: true, ignored: "terminal" }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const { error } = await db
    .from("emails")
    .update({ status: newStatus })
    .eq("resend_message_id", statusEv.data.email_id);
  if (error) {
    return new Response(JSON.stringify({ ok: false, reason: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
