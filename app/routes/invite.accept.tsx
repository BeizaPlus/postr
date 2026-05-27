import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Check, Mail, AlertCircle } from "lucide-react";
import { useStore } from "../lib/store";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { createDbAdapter } from "../lib/db.supabase";

export function meta() {
  return [{ title: "Accept invite — Postr" }];
}

type Phase = "loading" | "redeeming" | "name" | "success" | "error";

// The auth link Supabase sends drops the session into the URL — as a hash
// fragment (#access_token=…) after /auth/v1/verify, or a ?code= for PKCE.
// If either is present, a sign-in is in flight and we must wait for the
// global auth listener to process it rather than bouncing to /login.
function urlHasAuthResult(): boolean {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash ?? "";
  const search = window.location.search ?? "";
  return (
    hash.includes("access_token") ||
    hash.includes("error") ||
    /[?&]code=/.test(search)
  );
}

export default function AcceptInvite() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const session = useStore((s) => s.session);
  const adapter = useStore((s) => s._adapter);
  const setAdapter = useStore((s) => s.setAdapter);
  const setSession = useStore((s) => s.setSession);
  const redeemInvite = useStore((s) => s.redeemInvite);

  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  // Captured once on mount, before supabase-js strips the auth hash from the
  // URL. If the link carried a session, we must never bounce to /login while
  // the global auth listener finishes processing it.
  const [hadAuthResult] = useState(urlHasAuthResult);

  useEffect(() => {
    if (!token) {
      setError("This invite link is missing its token.");
      setPhase("error");
      return;
    }

    // Wait for the auth listener to settle. `undefined` = still resolving.
    if (session === undefined) return;

    if (session === null) {
      // The link should have delivered a session. If it carried auth params,
      // the listener just hasn't finished — keep waiting. Only a genuinely
      // bare link (stale/forwarded, no inbound auth) falls back to /login.
      if (hadAuthResult) return;
      const here = `/invite/accept?token=${encodeURIComponent(token)}`;
      navigate(`/login?next=${encodeURIComponent(here)}`, { replace: true });
      return;
    }

    // Authenticated. The accept route lives outside the layouts that wire up
    // the Supabase adapter, so set one up ourselves before redeeming.
    if (isSupabaseConfigured && !adapter) {
      setAdapter(createDbAdapter(supabase()));
      return;
    }

    // Only run the redeem once.
    if (phase !== "loading") return;

    let cancelled = false;
    setPhase("redeeming");
    redeemInvite(token)
      .then(() => {
        if (cancelled) return;
        // First-time invited users have no display name yet — collect one
        // before sending them to the dashboard. Existing users skip straight
        // through.
        if (!session.displayName) {
          setPhase("name");
        } else {
          finish();
        }
      })
      .catch((e) => {
        if (cancelled) return;
        const msg =
          (e instanceof Error ? e.message : null) ?? "We couldn't accept this invite.";
        setError(prettyError(msg));
        setPhase("error");
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, session, adapter, hadAuthResult]);

  function finish() {
    setPhase("success");
    setTimeout(() => navigate("/app/outbox", { replace: true }), 700);
  }

  async function submitName(e: React.FormEvent) {
    e.preventDefault();
    const display = name.trim();
    if (!display) return;
    setSavingName(true);
    try {
      if (isSupabaseConfigured) {
        const { error: upErr } = await supabase().auth.updateUser({
          data: { display_name: display },
        });
        if (upErr) throw upErr;
      }
      // Mirror into the store session so the UI shows the name immediately.
      if (session) setSession({ ...session, displayName: display });
      finish();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save your name.";
      setError(msg);
      setPhase("error");
    } finally {
      setSavingName(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 font-sans">
      <div className="w-full max-w-sm text-center">
        {phase === "loading" || phase === "redeeming" ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
              <Mail className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h1 className="text-[18px] font-semibold text-neutral-900">
              {phase === "redeeming" ? "Adding you to the workspace…" : "Loading invite…"}
            </h1>
          </>
        ) : phase === "name" ? (
          <form onSubmit={submitName} className="text-left">
            <h1 className="text-center text-[18px] font-semibold text-neutral-900">
              You're in — what should we call you?
            </h1>
            <p className="mt-1.5 mb-5 text-center text-[13px] text-neutral-500">
              This is the name your teammates will see.
            </p>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[14px] text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingName || !name.trim()}
              className="mt-3 w-full rounded-xl bg-neutral-900 px-4 py-2.5 text-[14px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {savingName ? "Saving…" : "Continue to dashboard"}
            </button>
          </form>
        ) : phase === "success" ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="h-6 w-6" strokeWidth={2} />
            </div>
            <h1 className="text-[18px] font-semibold text-neutral-900">You're all set.</h1>
            <p className="mt-2 text-[14px] text-neutral-500">Taking you to your workspace…</p>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AlertCircle className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h1 className="text-[18px] font-semibold text-neutral-900">
              Invite can't be used
            </h1>
            <p className="mt-2 text-[14px] text-neutral-500">{error}</p>
            <button
              onClick={() => navigate("/app/outbox", { replace: true })}
              className="mt-4 rounded-lg bg-neutral-900 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-neutral-800"
            >
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Map the raw server reasons into something a teammate can act on.
function prettyError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("expired")) return "This invite has expired — ask an admin to send a new one.";
  if (m.includes("already used")) return "This invite has already been accepted.";
  if (m.includes("different email"))
    return "This invite was sent to a different email address. Sign in with the invited address.";
  if (m.includes("not found")) return "This invite link is no longer valid.";
  return raw;
}
