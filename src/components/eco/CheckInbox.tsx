import { AlertCircle, ArrowLeft, Check, Loader2, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";

const RESEND_COOLDOWN_SECONDS = 45;

function mailboxFor(email: string): { label: string; href: string } | null {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return { label: "Open Gmail", href: "https://mail.google.com/" };
  }
  if (["outlook.com", "hotmail.com", "live.com", "msn.com"].includes(domain)) {
    return { label: "Open Outlook", href: "https://outlook.live.com/mail/" };
  }
  if (domain === "yahoo.com") {
    return { label: "Open Yahoo Mail", href: "https://mail.yahoo.com/" };
  }
  if (domain === "icloud.com" || domain === "me.com") {
    return { label: "Open iCloud Mail", href: "https://www.icloud.com/mail/" };
  }
  if (domain === "proton.me" || domain === "protonmail.com") {
    return { label: "Open Proton Mail", href: "https://mail.proton.me/" };
  }
  return null;
}

const STEPS = [
  {
    title: "Open your inbox",
    detail: "Look for an email from Aurollis with a confirmation button.",
  },
  {
    title: "Tap the confirmation button",
    detail: "It confirms your account, signs you in and brings you back here.",
  },
  {
    title: "Your data starts syncing",
    detail: "The measurements on this device are copied into your account.",
  },
] as const;

/** Shown after an email sign-up while the account waits for its confirmation link. */
export function CheckInbox({
  email,
  onBackToSignIn,
  onUseDifferentEmail,
}: {
  email: string;
  onBackToSignIn: () => void;
  onUseDifferentEmail: () => void;
}) {
  const { resendConfirmation } = useAuth();
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const mailbox = mailboxFor(email);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleResend() {
    if (resending || cooldown > 0) return;
    setResending(true);
    setResendError(null);
    const result = await resendConfirmation(email);
    setResending(false);
    if (result.ok) {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.success("Confirmation email sent again.");
    } else {
      setResendError(result.message ?? "We couldn't resend the email. Try again in a moment.");
    }
  }

  return (
    <div className="flex flex-col">
      <div className="relative grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
        <Mail className="size-6" aria-hidden />
        <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
          <Check className="size-3.5" aria-hidden />
        </span>
      </div>

      <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        One last step
      </p>
      <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">Confirm your email</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        We sent a confirmation link to the inbox below. One click and your account is ready.
      </p>

      <p className="mt-4 flex items-center gap-2.5 rounded-2xl border border-border bg-card/50 px-3.5 py-3 text-sm font-semibold">
        <Mail className="size-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 break-all">{email}</span>
      </p>

      <ol className="mt-5 flex flex-col gap-3.5">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/12 text-xs font-bold text-primary">
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-semibold leading-snug">{step.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-col gap-2">
        {mailbox && (
          <Button size="lg" className="w-full" asChild>
            <a href={mailbox.href} target="_blank" rel="noopener noreferrer">
              <Mail className="size-4" aria-hidden />
              {mailbox.label}
            </a>
          </Button>
        )}
        <Button
          type="button"
          size="lg"
          variant={mailbox ? "outline" : "default"}
          className="w-full"
          disabled={resending || cooldown > 0}
          onClick={() => void handleResend()}
        >
          {resending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="size-4" aria-hidden />
          )}
          {resending
            ? "Sending…"
            : cooldown > 0
              ? `Resend email in ${cooldown}s`
              : "Resend confirmation email"}
        </Button>
      </div>

      {resendError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm leading-relaxed text-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <span>{resendError}</span>
        </div>
      )}

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
        <span>
          Nothing yet? Check your spam or promotions folder, and give it a minute to arrive. The
          link only works once and expires after a short while.
        </span>
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
        <button
          type="button"
          onClick={onUseDifferentEmail}
          className="cursor-pointer font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Use a different email
        </button>
        <button
          type="button"
          onClick={onBackToSignIn}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to sign in
        </button>
      </div>
    </div>
  );
}
