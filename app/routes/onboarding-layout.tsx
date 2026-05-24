import { useEffect } from "react";
import { Outlet } from "react-router";
import { useAuth, useRequireSession } from "../lib/auth";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useStore } from "../lib/store";
import { createDbAdapter } from "../lib/db.supabase";

/**
 * Layout for /onboarding/*.
 *
 * Gates on session (anonymous users get sent to /login) and bounces already-
 * onboarded users forward to /app/outbox. Also kicks off Supabase hydration
 * so that bounce decision is made against server truth, not stale local
 * state.
 */
export default function OnboardingLayout() {
  useRequireSession();
  const { isLoading, isAuthenticated } = useAuth();
  const supabaseHydrated = useStore((s) => s.supabaseHydrated);
  const hydrateFromSupabase = useStore((s) => s.hydrateFromSupabase);

  useEffect(() => {
    if (isSupabaseConfigured && isAuthenticated && !supabaseHydrated) {
      const adapter = createDbAdapter(supabase());
      hydrateFromSupabase(adapter);
    }
  }, [isAuthenticated, supabaseHydrated, hydrateFromSupabase]);

  const waitingForHydration = isSupabaseConfigured && isAuthenticated && !supabaseHydrated;
  if (isLoading || !isAuthenticated || waitingForHydration) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-neutral-50 text-[13px] text-neutral-500">
        {waitingForHydration ? "Loading your workspace…" : "Checking your session…"}
      </div>
    );
  }

  return <Outlet />;
}
