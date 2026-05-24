// Shared helpers for verifying the caller of an edge function.
//
// The default Supabase function deployment accepts any anon-key request.
// That alone is enough for cross-tenant abuse (any signed-in user can pass
// another workspace's id and get the function to act on it). Every function
// that touches workspace-scoped data MUST resolve the caller's user id from
// the Authorization header and then check workspace membership explicitly,
// because the function runs with the SERVICE ROLE key (RLS is bypassed).

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

export function adminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRole) {
    throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured");
  }
  return createClient(url, serviceRole);
}

/**
 * Resolve the caller's auth user id from the Authorization: Bearer <JWT> header.
 * Returns null if the token is missing or invalid. Use the *anon* key client so
 * `getUser(jwt)` can verify the JWT against Supabase Auth.
 */
export async function getCallerUserId(req: Request): Promise<string | null> {
  const header = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return null;
  const sb = createClient(url, anon);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

/** True iff the user is a member of the workspace (any role). */
export async function isWorkspaceMember(
  db: SupabaseClient,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  return !error && Boolean(data);
}
