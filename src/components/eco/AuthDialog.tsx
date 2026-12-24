import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth/provider";

export type AuthMode = "signin" | "signup";

interface AuthDialogContextValue {
  open: (mode?: AuthMode) => void;
  close: () => void;
}

const AuthDialogContext = createContext<AuthDialogContextValue | null>(null);

const OVERLAY_CLASS =
  "fixed inset-0 z-50 bg-background/55 backdrop-blur-md duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0";

const CONTENT_CLASS =
  "glass-strong fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[26rem] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6 text-foreground outline-none duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 sm:p-7";

const CLOSE_BUTTON_CLASS =
  "absolute right-4 top-4 grid size-9 cursor-pointer place-items-center rounded-full border border-border bg-card/60 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 45;

export function AuthDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [sessionKey, setSessionKey] = useState(0);

  const open = useCallback((nextMode: AuthMode = "signin") => {
    setMode(nextMode);
    setSessionKey((key) => key + 1);
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <AuthDialogContext.Provider value={value}>
      {children}
      <DialogPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className={OVERLAY_CLASS} />
          <DialogPrimitive.Content className={CONTENT_CLASS}>
            <AuthDialogBody key={sessionKey} initialMode={mode} onDone={close} />
            <DialogPrimitive.Close className={CLOSE_BUTTON_CLASS} aria-label="Close account dialog">
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </AuthDialogContext.Provider>
  );
}

export function useAuthDialog() {
  const ctx = useContext(AuthDialogContext);
  if (!ctx) throw new Error("useAuthDialog must be used inside AuthDialogProvider");
  return ctx;
}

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

function AuthDialogBody({ initialMode, onDone }: { initialMode: AuthMode; onDone: () => void }) {
  const { status, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  useEffect(() => {
    if (status === "signed-in" && !pendingEmail) onDone();
  }, [status, pendingEmail, onDone]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setShowPassword(false);
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    // Enter during CJK IME composition confirms the candidate; never submit then.
    if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
      event.preventDefault();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const result = await signIn(trimmedEmail, password);
        if (result.ok) {
          toast.success("Signed in. Restoring your saved measurements…");
          onDone();
        } else {
          setError(result.message ?? "Something went wrong on our side. Try again in a moment.");
        }
      } else {
        const result = await signUp({ email: trimmedEmail, password, displayName });
        if (!result.ok) {
          setError(result.message ?? "Something went wrong on our side. Try again in a moment.");
        } else if (result.needsConfirmation) {
          setPendingEmail(trimmedEmail);
          setPassword("");
        } else {
          toast.success("Account created. Your measurements are syncing…");
          onDone();
        }
      }
    } finally {
      setBusy(false);
    }
  }

  if (pendingEmail) {
    return (
      <CheckInbox
        email={pendingEmail}
        onBackToSignIn={() => {
          setPendingEmail(null);
          switchMode("signin");
        }}
        onUseDifferentEmail={() => {
          setPendingEmail(null);
          switchMode("signup");
        }}
      />
    );
  }

  if (status === "unavailable") {
    return (
      <div className="pr-8">
        <span className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
        <DialogPrimitive.Title className="mt-5 text-xl font-semibold tracking-tight">
          Accounts are unavailable right now
        </DialogPrimitive.Title>
        <DialogPrimitive.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
          We can&apos;t reach the account service from this browser. You can keep using Aurollis on
          this device — your measurements stay in this browser.
        </DialogPrimitive.Description>
        <Button type="button" className="mt-6 w-full" size="lg" onClick={onDone}>
          Continue to dashboard
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="pr-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Aurollis account
        </p>
        <DialogPrimitive.Title className="mt-2 text-xl font-semibold tracking-tight">
          {mode === "signin" ? "Welcome back" : "Create your account"}
        </DialogPrimitive.Title>
        <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {mode === "signin"
            ? "Sign in to load the measurements saved to your account."
            : "Your new account starts with the measurements stored on this device."}
        </DialogPrimitive.Description>
      </div>

      <Tabs
        value={mode}
        onValueChange={(value) => switchMode(value === "signup" ? "signup" : "signin")}
        className="mt-5"
      >
        <TabsList
          className="grid w-full grid-cols-2 rounded-full bg-secondary/70 p-1"
          aria-label="Account access"
        >
          <TabsTrigger value="signin" className="rounded-full py-1.5">
            Sign in
          </TabsTrigger>
          <TabsTrigger value="signup" className="rounded-full py-1.5">
            Create account
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <form
        className="mt-5 flex flex-col gap-4"
        noValidate
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
      >
        {mode === "signup" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="auth-name">Name (optional)</Label>
            <Input
              id="auth-name"
              name="name"
              autoComplete="name"
              placeholder="How should Aurollis address you?"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={80}
              className="h-11 rounded-xl bg-background/50"
            />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="auth-email">Email</Label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 rounded-xl bg-background/50"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="auth-password">Password</Label>
          <div className="relative">
            <Input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder={mode === "signin" ? "Your password" : "At least 8 characters"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 rounded-xl bg-background/50 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden />
              ) : (
                <Eye className="size-4" aria-hidden />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm leading-relaxed text-foreground"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {busy
            ? mode === "signin"
              ? "Signing in…"
              : "Creating your account…"
            : mode === "signin"
              ? "Sign in"
              : "Create account"}
        </Button>
      </form>

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {mode === "signin"
          ? "Signing in loads the data saved to your account and replaces what's stored on this device."
          : "We'll copy the measurements on this device into your new account. You may need to confirm your email first."}
      </p>
    </div>
  );
}

function CheckInbox({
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

  const steps = [
    {
      title: "Open your inbox",
      detail: "Look for an email from Aurollis with a confirmation button.",
    },
    {
      title: "Click the confirmation link",
      detail: "It confirms your account and signs you straight in.",
    },
    {
      title: "Your data starts syncing",
      detail: "The measurements on this device are copied into your account.",
    },
  ];

  return (
    <div className="flex flex-col">
      <div className="relative grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
        <Mail className="size-6" aria-hidden />
        <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
          <Check className="size-3.5" aria-hidden />
        </span>
      </div>

      <DialogPrimitive.Title className="mt-5 text-xl font-semibold tracking-tight">
        Confirm your email
      </DialogPrimitive.Title>
      <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        We sent a confirmation link to the inbox below. One click and your account is ready.
      </DialogPrimitive.Description>

      <p className="mt-4 flex items-center gap-2.5 rounded-2xl border border-border bg-card/50 px-3.5 py-3 text-sm font-semibold">
        <Mail className="size-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 break-all">{email}</span>
      </p>

      <ol className="mt-5 flex flex-col gap-3.5">
        {steps.map((step, index) => (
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

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Nothing yet? Check your spam or promotions folder, and give it a minute to arrive.
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
        <button
          type="button"
          onClick={onUseDifferentEmail}
          className="cursor-pointer font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Use a different email
        </button>
        <button
          type="button"
          onClick={onBackToSignIn}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to sign in
        </button>
      </div>
    </div>
  );
}
