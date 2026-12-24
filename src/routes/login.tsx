import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";

import { useAuthDialog } from "@/components/eco/AuthDialog";

const TITLE = "Sign in — Aurollis account";
const DESCRIPTION =
  "Sign in or create your Aurollis account to sync your measurements, BMI history and Smart Aid reports across devices.";

/**
 * /login no longer renders a separate account page. It sends the visitor to the
 * dashboard and opens the sign-in popup over it, so older links still work.
 */
export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: LoginRedirect,
});

function LoginRedirect() {
  const { open } = useAuthDialog();
  const navigate = useNavigate();

  useEffect(() => {
    open("signin");
    void navigate({ to: "/", replace: true });
  }, [open, navigate]);

  return (
    <div className="grid min-h-screen place-items-center bg-background text-foreground">
      <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
      <span className="sr-only">Opening sign in…</span>
    </div>
  );
}
