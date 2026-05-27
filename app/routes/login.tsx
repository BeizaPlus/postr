import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Mail } from "lucide-react";
import { signInWithMagicLink, useRedirectIfAuthed } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";

export function meta() {
  return [{ title: "Sign in — Postr" }];
}

function safeNext(raw: string | null): string {
  const fallback = "/app/outbox";
  if (!raw) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  return raw;
}

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get("next"));
  // If a session already exists (e.g. browser back-button into /login),
  // bounce the user forward instead of showing the sign-in form again.
  useRedirectIfAuthed(next);

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInWithMagicLink(email, next);
      if (isSupabaseConfigured) {
        setSent(true);
      } else {
        navigate(next, { replace: true });
      }
    } catch (err: any) {
      setError(err?.message ?? "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 font-sans">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Mail className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-[18px] font-semibold text-neutral-900">Check your inbox</h1>
          <p className="mt-2 text-[14px] text-neutral-600">
            We sent a sign-in link to <span className="font-medium">{email}</span>.
          </p>
          <button
            onClick={() => { setSent(false); setEmail(""); }}
            className="mt-4 text-[13px] text-neutral-500 hover:text-neutral-900"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 font-sans">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-[28px] font-semibold tracking-tight text-neutral-900">
            postr
          </div>
          <p className="mt-1.5 text-[14px] text-neutral-500">
            Sign in with your work email
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 focus-within:border-neutral-400">
            <Mail className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full bg-transparent text-[14px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              autoFocus
            />
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-[13px] text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-neutral-900 px-4 py-2.5 text-[14px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {busy ? "One moment…" : "Send magic link"}
          </button>
        </form>

        <p className="mt-6 text-center text-[12px] text-neutral-400">
          By signing in you agree to send only legitimate, consented email.
        </p>
      </div>
    </div>
  );
}
