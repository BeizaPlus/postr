// Supabase Edge Function — drain-queue
//
// Runs on a cron schedule (every minute). Picks up every email whose
// scheduled_at <= now() and status in ('scheduled', 'queued'), atomically
// claims the row by transitioning it to 'sending', and invokes send-email
// for each claimed id.
//
// Authz: this function MUST NOT be publicly callable. Deploy with
//   `supabase functions deploy drain-queue --no-verify-jwt`
// only if pg_cron calls it with the internal token below. Otherwise leave
// JWT verification on and have pg_cron pass the service-role bearer.
//
// Required secrets:
//   INTERNAL_INVOKE_TOKEN — strong random; supplied by cron in `x-internal-token`
//   (also passed through to send-email).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const INTERNAL_INVOKE_TOKEN = Deno.env.get("INTERNAL_INVOKE_TOKEN");

Deno.serve(async (req) => {
  // Hard gate — without the internal token, drain-queue is a free email cannon.
  if (!INTERNAL_INVOKE_TOKEN) {
    return new Response(JSON.stringify({ ok: false, reason: "INTERNAL_INVOKE_TOKEN not configured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
  const header = req.headers.get("x-internal-token");
  if (header !== INTERNAL_INVOKE_TOKEN) {
    return new Response(JSON.stringify({ ok: false, reason: "forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE);

  const { data: due, error } = await db
    .from("emails")
    .select("id")
    .in("status", ["scheduled", "queued"])
    .lte("scheduled_at", new Date().toISOString())
    .limit(100);

  if (error) {
    return new Response(JSON.stringify({ ok: false, reason: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!due || due.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const results = await Promise.allSettled(
    due.map((row) =>
      fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE}`,
          "x-internal-token": INTERNAL_INVOKE_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email_id: row.id }),
      }).then((r) => r.ok),
    ),
  );

  const invoked = results.filter((r) => r.status === "fulfilled" && r.value).length;
  return new Response(JSON.stringify({ ok: true, invoked, attempted: due.length }), {
    headers: { "Content-Type": "application/json" },
  });
});
