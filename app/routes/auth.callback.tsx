import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useStore } from "../lib/store";

export function meta() {
  return [{ title: "Signing you in… — Postr" }];
}

// Only allow same-origin in-app paths. Rejects absolute URLs, protocol-relative
// "//evil.com" forms, and anything that doesn't start with a single "/".
function safeNext(raw: string | null): string {
  const fallback = "/app/outbox";
  if (!raw) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  return raw;
}

export default function AuthCallback() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setSession = useStore((s) => s.setSession);

  useEffect(() => {
    const next = safeNext(params.get("next"));

    if (!isSupabaseConfigured) {
      navigate(next, { replace: true });
      return;
    }

    const sb = supabase();
    sb.auth.getUser().then(({ data, error }) => {
      if (error || !data.user) {
        navigate("/login?error=callback", { replace: true });
        return;
      }
      setSession({
        userId: data.user.id,
        email: data.user.email ?? "",
        displayName: data.user.user_metadata?.display_name as string | undefined,
      });
      navigate(next, { replace: true });
    });
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center text-[13px] text-neutral-500">
      Signing you in…
    </div>
  );
}
