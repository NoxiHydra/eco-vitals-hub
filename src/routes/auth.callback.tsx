import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Confirming your account — Aurollis";

interface CallbackSearch {
  code?: string | undefined;
  error?: string | undefined;
  error_description?: string | undefined;
}

export const Route = createFileRoute("/auth/callback")({
  validateSearch: (search: Record<string, unknown>): CallbackSearch => ({
    ...(typeof search["code"] === "string" && search["code"] ? { code: search["code"] } : {}),
    ...(typeof search["error"] === "string" && search["error"]
      ? { error: search["error"] }
      : {}),
    ...(typeof search["error_description"] === "string" && search["error_description"]
      ? { error_description: search["error_description"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Finish confirming your Aurollis account." },
    ],
  }),
  component: AuthCallback,
});

const LINK_FAILURE =
  "We couldn't finish confirming this link. Confirmation links only work once, and only in the browser where you created the account. Try signing in instead.";

function AuthCallback() {
  const { code, error: errorParam } = Route.useSearch();
  const navigate = useNavigate();
  const [failure, setFailure] = useState<string | null>(null);
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;

    if (errorParam) {
      setFailure(
        "We couldn't confirm this link. It may have expired — try signing in to send a fresh one.",
      );
      return;
    }
    if (!code) {
      setFailure(
        "This link is missing its confirmation code. Open the link from your email again, or sign in.",
      );
      return;
    }

    void (async () => {
      try {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setFailure(LINK_FAILURE);
        } else {
          navigate({ to: "/", replace: true });
        }
      } catch {
        setFailure(
          "We couldn't finish confirming this link. Check your connection and open the link again, or sign in.",
        );
      }
    })();
  }, [code, errorParam, navigate]);

  return (
    <main className="app-shell grid min-h-screen place-items-center bg-background px-5 py-12 text-foreground">
      <section
        className="glass-strong eco-fade-up w-full max-w-md p-8 text-center"
        aria-live="polite"
      >
        {failure ? (
          <>
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
              <ShieldAlert className="size-5" aria-hidden />
            </span>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              We couldn&apos;t confirm your account
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{failure}</p>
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
        ) : (
          <>
            <Loader2
              className="mx-auto size-8 animate-spin text-primary"
              aria-hidden
            />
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
