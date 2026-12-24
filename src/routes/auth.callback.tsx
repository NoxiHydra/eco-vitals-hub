import type { Session } from "@supabase/supabase-js";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Confirming your account — Aurollis";
const DASHBOARD_PATH = "/";
const REDIRECT_DELAY_MS = 1200;

const EMAIL_OTP_TYPES = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
] as const;
type EmailOtpType = (typeof EMAIL_OTP_TYPES)[number];

interface CallbackSearch {
  code?: string | undefined;
  token_hash?: string | undefined;
  type?: string | undefined;
  error?: string | undefined;
  error_code?: string | undefined;
}

function pickString(search: Record<string, unknown>, key: string): string | undefined {
  const value = search[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export const Route = createFileRoute("/auth/callback")({
  validateSearch: (search: Record<string, unknown>): CallbackSearch => {
    const code = pickString(search, "code");
    const tokenHash = pickString(search, "token_hash");
    const type = pickString(search, "type");
    const error = pickString(search, "error");
    const errorCode = pickString(search, "error_code");
    return {
      ...(code ? { code } : {}),
      ...(tokenHash ? { token_hash: tokenHash } : {}),
      ...(type ? { type } : {}),
      ...(error ? { error } : {}),
      ...(errorCode ? { error_code: errorCode } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Finish confirming your Aurollis account." },
    ],
  }),
  component: AuthCallback,
});

const MESSAGES = {
  missingCode:
    "This link is missing its confirmation code. Open the link from your email again, or sign in.",
  expired:
    "This confirmation link has expired or was already used. Head back to sign in to request a fresh one.",
  denied:
    "We couldn't confirm this link. It may have expired — try signing in to send a fresh one.",
  linkFailed:
    "We couldn't finish confirming this link. Confirmation links only work once, and only in the browser where you created the account. Try signing in instead.",
  network:
    "We couldn't finish confirming this link. Check your connection and open the link again, or sign in.",
} as const;

type Phase =
  | { kind: "working" }
  | { kind: "success"; email: string | null }
  | { kind: "error"; message: string };

function isEmailOtpType(value: string | undefined): value is EmailOtpType {
  return value !== undefined && (EMAIL_OTP_TYPES as readonly string[]).includes(value);
}

/**
 * Reads confirmation params from both the query string (PKCE `code`) and the URL
 * hash, because Supabase redirects failed verifications (expired/denied links)
 * back with `#error=...` fragment parameters.
 */
function readLinkParams(): Record<string, string> {
  const params: Record<string, string> = {};
  const url = new URL(window.location.href);
  url.searchParams.forEach((value, key) => {
    if (value) params[key] = value;
  });
  const hash = url.hash.replace(/^#/, "");
  if (hash) {
    new URLSearchParams(hash).forEach((value, key) => {
      if (value && !(key in params)) params[key] = value;
    });
  }
  return params;
}

function AuthCallback() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>({ kind: "working" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = readLinkParams();
    const errorCode = params["error_code"];
    const error = params["error"];

    if (errorCode || error) {
      setPhase({
        kind: "error",
        message:
          errorCode === "otp_expired" || error === "access_denied"
            ? MESSAGES.expired
            : MESSAGES.denied,
      });
      return;
    }

    const code = params["code"];
    const tokenHash = params["token_hash"];
    const type = params["type"];

    if (!code && !(tokenHash && isEmailOtpType(type))) {
      setPhase({ kind: "error", message: MESSAGES.missingCode });
      return;
    }

    void (async () => {
      try {
        let session: Session | null = null;

        if (code) {
          // PKCE confirmation: trade the one-time code for a session using the
          // verifier supabase-js stored in this browser when the user signed up.
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            setPhase({ kind: "error", message: MESSAGES.linkFailed });
            return;
          }
          session = data.session;
        } else if (tokenHash && isEmailOtpType(type)) {
          const { data, error: verifyError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type,
          });
          if (verifyError) {
            setPhase({ kind: "error", message: MESSAGES.linkFailed });
            return;
          }
          session = data.session;
        }

        if (!session) {
          setPhase({ kind: "error", message: MESSAGES.linkFailed });
          return;
        }

        // Confirm the session really belongs to a verified user before letting them in.
        const { data: verified, error: userError } = await supabase.auth.getUser();
        if (userError || !verified.user) {
          setPhase({ kind: "error", message: MESSAGES.linkFailed });
          return;
        }

        setPhase({ kind: "success", email: verified.user.email ?? null });
      } catch {
        setPhase({ kind: "error", message: MESSAGES.network });
      }
    })();
  }, []);

  useEffect(() => {
    if (phase.kind !== "success") return;
    const timer = window.setTimeout(() => {
      navigate({ to: DASHBOARD_PATH, replace: true });
    }, REDIRECT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [phase, navigate]);

  return (
    <main className="app-shell grid min-h-screen place-items-center bg-background px-5 py-12 text-foreground">
      <section
        className="glass-strong eco-fade-up w-full max-w-md p-8 text-center"
        aria-live="polite"
      >
        {phase.kind === "error" ? (
          <>
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
              <ShieldAlert className="size-5" aria-hidden />
            </span>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              We couldn&apos;t confirm your account
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{phase.message}</p>
            <Button className="mt-6 w-full" size="lg" asChild>
              <Link to="/login">Go to sign in</Link>
            </Button>
            <Link
              to="/"
              className="mt-4 inline-block text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Continue without an account
            </Link>
          </>
        ) : phase.kind === "success" ? (
          <>
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <CheckCircle2 className="size-5" aria-hidden />
            </span>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">Email confirmed</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {phase.email ? (
                <>
                  You&apos;re signed in as{" "}
                  <span className="font-semibold text-foreground">{phase.email}</span>. Taking you
                  to your dashboard with your saved measurements…
                </>
              ) : (
                <>
                  Your account is confirmed and you&apos;re signed in. Taking you to your dashboard…
                </>
              )}
            </p>
            <Button className="mt-6 w-full" size="lg" asChild>
              <Link to={DASHBOARD_PATH}>Go to your dashboard</Link>
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-8 animate-spin text-primary" aria-hidden />
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">Confirming your account…</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This only takes a moment. You&apos;ll be taken to your dashboard with your saved
              measurements.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
