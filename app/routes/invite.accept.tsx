import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Check, Mail, AlertCircle } from "lucide-react";
import { useStore } from "../lib/store";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { createDbAdapter } from "../lib/db.supabase";

export function meta() {
  return [{ title: "Accept invite — Postr" }];
}

type Phase = "loading" | "needsLogin" | "redeeming" | "success" | "error";

export default function AcceptInvite() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const session = useStore((s) => s.session);
  const adapter = useStore((s) => s._adapter);
  const setAdapter = useStore((s) => s.setAdapter);
  const redeemInvite = useStore((s) => s.redeemInvite);

  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("This invite link is missing its token.");
      setPhase("error");
      return;
    }

    // Wait for the auth listener to settle. `undefined` means "still loading".
    if (session === undefined) return;

    if (session === null) {
      // Stash the full URL in the `next` query so /login bounces back here
      // after sign-in. The auth.callback page already honors this param.
      const here = `/invite/accept?token=${encodeURIComponent(token)}`;
      navigate(`/login?next=${encodeURIComponent(here)}`, { replace: true });
      return;
    }

    // The accept route lives outside the layouts that normally set up the
    // adapter (app-layout / onboarding-layout). Wire one ourselves so redeem
    // can call the edge functions even on a brand-new invitee with no
    // workspace.
    if (isSupabaseConfigured && !adapter) {
      setAdapter(createDbAdapter(supabase()));
      return;
    }

    let cancelled = false;
    setPhase("redeeming");
    redeemInvite(token)
      .then(() => {
        if (cancelled) return;
        setPhase("success");
        // Give the user a beat to see the success state.
        setTimeout(() => navigate("/app/outbox", { replace: true }), 900);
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
  }, [token, session, adapter, setAdapter, redeemInvite, navigate]);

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
        ) : phase === "success" ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="h-6 w-6" strokeWidth={2} />
            </div>
            <h1 className="text-[18px] font-semibold text-neutral-900">You're in.</h1>
            <p className="mt-2 text-[14px] text-neutral-500">
              Redirecting to your workspace…
            </p>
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
  if (m.includes("not found")) return "This invite link is no longer valid.";
  return raw;
}
