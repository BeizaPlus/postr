// Auth layer.
//
// Today: a "dev session" lives in the Zustand store so the app is fully
// exercisable without Supabase. The seed signs you in as you@local.dev.
//
// Tomorrow: when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are set, the
// `initAuthListener()` hook below subscribes to Supabase Auth and mirrors
// its session into the same store slice. UI components depend only on the
// store — nothing reads from Supabase directly — so the swap is invisible
// to them.

import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { isSupabaseConfigured, supabase } from "./supabase";
import { useStore } from "./store";
import type { Session } from "./types";

export function useAuth() {
  const session = useStore((s) => s.session);
  return {
    session,
    // `undefined` means "still resolving" — that's NOT authenticated. The
    // old check `session !== null` treated undefined as authenticated and
    // let hydration fire with a stale currentUserId.
    isAuthenticated: session !== null && session !== undefined,
    isLoading: session === undefined,
    user: session ?? null,
  };
}

/**
 * Gate for routes that require an authenticated session AND a workspace
 * membership (the main `/app/*` surface).
 *
 * - No session (`null`) → /login?next=…
 * - Session loading (`undefined`) → wait
 * - Session valid, hydration in flight → wait (avoids the /onboarding race)
 * - No workspace → /onboarding
 */
export function useRequireAuth() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const session = useStore((s) => s.session);
  const memberships = useStore((s) => s.members);
  const currentUserId = useStore((s) => s.currentUserId);
  const supabaseHydrated = useStore((s) => s.supabaseHydrated);

  useEffect(() => {
    if (session === undefined) return;
    if (session === null) {
      const next = encodeURIComponent(pathname + search);
      navigate(`/login?next=${next}`, { replace: true });
      return;
    }
    if (isSupabaseConfigured && !supabaseHydrated) return;

    const hasWorkspace = memberships.some((m) => m.userId === currentUserId);
    if (!hasWorkspace && !pathname.startsWith("/onboarding")) {
      navigate("/onboarding", { replace: true });
    }
  }, [session, memberships, currentUserId, supabaseHydrated, pathname, search, navigate]);
}

/**
 * Gate for routes that require an authenticated session but NOT a workspace
 * (i.e. /onboarding/*). Bounces signed-in users with an existing workspace
 * forward to /app/outbox so the onboarding form can't be replayed.
 */
export function useRequireSession() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const session = useStore((s) => s.session);
  const memberships = useStore((s) => s.members);
  const currentUserId = useStore((s) => s.currentUserId);
  const supabaseHydrated = useStore((s) => s.supabaseHydrated);

  useEffect(() => {
    if (session === undefined) return;
    if (session === null) {
      const next = encodeURIComponent(pathname + search);
      navigate(`/login?next=${next}`, { replace: true });
      return;
    }
    if (isSupabaseConfigured && !supabaseHydrated) return;

    const hasWorkspace = memberships.some((m) => m.userId === currentUserId);
    if (hasWorkspace) {
      navigate("/app/outbox", { replace: true });
    }
  }, [session, memberships, currentUserId, supabaseHydrated, pathname, search, navigate]);
}

/**
 * Inverse gate for /login and /auth/callback: if a session resolves to a
 * real user, bounce them out of the auth screens. /auth/callback uses its
 * own logic so this is mainly for /login (don't show "sign in" to a user
 * who's already signed in).
 */
export function useRedirectIfAuthed(target = "/app/outbox") {
  const navigate = useNavigate();
  const session = useStore((s) => s.session);

  useEffect(() => {
    if (session === undefined || session === null) return;
    navigate(target, { replace: true });
  }, [session, target, navigate]);
}

/**
 * Top-level effect that wires Supabase Auth -> store session, if configured.
 * Called once in the root component.
 */
export function useSupabaseAuthListener() {
  const setSession = useStore((s) => s.setSession);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sb = supabase();

    sb.auth.getUser().then(({ data }) => {
      if (data.user) {
        setSession({
          userId: data.user.id,
          email: data.user.email ?? "",
          displayName: data.user.user_metadata?.display_name as
            | string
            | undefined,
        });
      } else {
        setSession(null);
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => {
      if (s?.user) {
        setSession({
          userId: s.user.id,
          email: s.user.email ?? "",
          displayName: s.user.user_metadata?.display_name as string | undefined,
        });
      } else {
        setSession(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [setSession]);
}

export async function signInWithMagicLink(email: string, next?: string): Promise<void> {
  if (!isSupabaseConfigured) {
    // Dev path: pretend the link was clicked.
    useStore.getState().setSession({
      userId: "u_dev_local",
      email,
      displayName: email.split("@")[0],
    });
    return;
  }
  const sb = supabase();
  // Thread `next` through the callback so flows like invite-accept can
  // return the user to where they came from after the magic link clicks.
  // Only same-origin paths are honored; anything else is dropped by the
  // callback's `safeNext`.
  const base = `${window.location.origin}/auth/callback`;
  const redirect = next ? `${base}?next=${encodeURIComponent(next)}` : base;
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirect },
  });
  if (error) throw error;
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<void> {
  if (!isSupabaseConfigured) {
    useStore.getState().setSession({
      userId: "u_dev_local",
      email,
      displayName: email.split("@")[0],
    });
    return;
  }
  const sb = supabase();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured) {
    try {
      await supabase().auth.signOut();
    } catch {
      /* fall through to local clear */
    }
  }
  useStore.getState().setSession(null);
}

export type { Session };
