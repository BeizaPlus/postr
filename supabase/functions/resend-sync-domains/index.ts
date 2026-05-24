import { Resend } from "https://esm.sh/resend@4";
import {
  CORS_HEADERS,
  adminClient,
  getCallerUserId,
  isWorkspaceMember,
  jsonResponse,
} from "../_shared/auth.ts";

interface SyncPayload {
  workspaceId: string;
}

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ ok: false, reason: "Method not allowed" }, 405);

  if (!RESEND_API_KEY) return jsonResponse({ ok: false, reason: "RESEND_API_KEY not configured" }, 500);

  let payload: SyncPayload;
  try {
    payload = (await req.json()) as SyncPayload;
  } catch {
    return jsonResponse({ ok: false, reason: "Invalid JSON body" }, 400);
  }
  const { workspaceId } = payload;
  if (!workspaceId) return jsonResponse({ ok: false, reason: "workspaceId required" }, 400);

  const callerId = await getCallerUserId(req);
  if (!callerId) return jsonResponse({ ok: false, reason: "unauthorized" }, 401);

  const db = adminClient();

  // Verify membership BEFORE doing anything — otherwise we leak Resend domains
  // across tenants for anyone holding the anon JWT.
  const isMember = await isWorkspaceMember(db, workspaceId, callerId);
  if (!isMember) return jsonResponse({ ok: false, reason: "forbidden" }, 403);

  try {
    const resend = new Resend(RESEND_API_KEY);
    const { data, error } = await resend.domains.list();
    if (error || !data?.data) {
      return jsonResponse({ ok: false, reason: error?.message ?? "No data" }, 502);
    }

    const now = new Date().toISOString();
    let upserted = 0;

    for (const domain of data.data) {
      const status = domain.status === "verified" ? "verified" : "pending";
      const existing = await db
        .from("resend_domains")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("name", domain.name)
        .maybeSingle();

      let res;
      if (existing.data) {
        res = await db
          .from("resend_domains")
          .update({ status, region: domain.region ?? null, refreshed_at: now })
          .eq("id", existing.data.id);
      } else {
        res = await db.from("resend_domains").insert({
          id: domain.id,
          workspace_id: workspaceId,
          name: domain.name,
          region: domain.region ?? null,
          status,
          refreshed_at: now,
        });
      }
      if (res.error) {
        return jsonResponse({ ok: false, reason: res.error.message }, 502);
      }
      upserted++;
    }

    await db.from("workspaces").update({ resend_connected_at: now }).eq("id", workspaceId);

    return jsonResponse({ ok: true, domains: upserted });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return jsonResponse({ ok: false, reason: msg }, 502);
  }
});
