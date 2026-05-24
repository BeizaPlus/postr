import { useEffect } from "react";
import { Outlet } from "react-router";
import { Sidebar } from "../components/Sidebar";
import { useAuth, useRequireAuth } from "../lib/auth";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useStore } from "../lib/store";
import { createDbAdapter } from "../lib/db.supabase";

export default function AppLayout() {
  useRequireAuth();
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

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white font-sans text-neutral-900 max-lg:relative">
      <Sidebar />
      <main className="flex flex-1 flex-col overflow-hidden bg-neutral-50/40">
        <Outlet />
      </main>
    </div>
  );
}
