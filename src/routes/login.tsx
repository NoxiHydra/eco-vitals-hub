import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";

import { ThemeToggle } from "@/components/eco/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth/provider";

const TITLE = "Sign in — Aurollis account";
const DESCRIPTION =
  "Sign in or create your Aurollis account to sync your measurements, BMI history and Smart Aid reports across devices.";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BENEFITS = [
  {
    icon: RefreshCw,
    title: "Saved as you log",
    detail: "Every measurement you record is stored to your account automatically.",
  },
  {
    icon: HeartPulse,
    title: "Same baseline everywhere",
    detail: "Your baseline and change detection are recalculated on any device you sign in to.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    detail: "Your account only ever sees your own health data.",
  },
] as const;

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: LoginPage,
});

type AuthMode = "signin" | "signup";

function LoginPage() {
  const { status, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  useEffect(() => {
    if (status === "signed-in" && !pendingEmail) {
      navigate({ to: "/", replace: true });
    }
  }, [status, pendingEmail, navigate]);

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
          navigate({ to: "/", replace: true });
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
          navigate({ to: "/", replace: true });
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center gap-10 px-5 py-12 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center lg:gap-16 lg:px-8">
        <section className="eco-fade-up">
          <Link to="/" className="inline-block" aria-label="Aurollis home">
            <img
              src="/aurollis-logo-light-transparent.png"
              alt="Aurollis — Understand Your Health. Earlier."
              className="w-56 max-w-full dark:hidden"
            />
            <img
              src="/aurollis-logo-dark-transparent.png"
              alt="Aurollis — Understand Your Health. Earlier."
              className="hidden w-56 max-w-full dark:block"
            />
          </Link>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Aurollis account
          </p>
          <h1 className="mt-3 max-w-xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
            Your health baseline, restored wherever you sign in.
          </h1>
          <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
            Sign in to pick up exactly where you left off. Your measurements, BMI history and
            Smart Aid reports follow you to any device you use.
          </p>
          <ul className="mt-8 flex max-w-lg flex-col gap-4">
            {BENEFITS.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="glass-strong eco-fade-up p-6 sm:p-8"
          aria-labelledby="account-heading"
        >
          {pendingEmail ? (
            <div>
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Mail className="size-5" aria-hidden />
              </span>
              <h2 id="account-heading" className="mt-5 text-2xl font-semibold tracking-tight">
                Check your inbox
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We sent a confirmation link to{" "}
                <span className="font-semibold text-foreground">{pendingEmail}</span>. Open it in
                this browser to finish creating your account — then your measurements start
                syncing.
              </p>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Can&apos;t find it? Check your spam folder, or wait a minute before trying again.
              </p>
              <Button
                type="button"
                className="mt-6 w-full"
                size="lg"
                variant="outline"
                onClick={() => {
                  setPendingEmail(null);
                  switchMode("signin");
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : status === "unavailable" ? (
            <div>
              <span className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
                <ShieldAlert className="size-5" aria-hidden />
              </span>
              <h2 id="account-heading" className="mt-5 text-2xl font-semibold tracking-tight">
                Accounts are unavailable right now
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We can&apos;t reach the account service from this browser. You can keep using
                Aurollis on this device — your measurements stay in this browser.
              </p>
              <Button type="button" className="mt-6 w-full" size="lg" asChild>
                <Link to="/">Continue to dashboard</Link>
              </Button>
            </div>
          ) : (
            <>
              <h2 id="account-heading" className="text-2xl font-semibold tracking-tight">
                {mode === "signin" ? "Welcome back" : "Create your account"}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {mode === "signin"
                  ? "Sign in to load the measurements saved to your account."
                  : "Your new account starts with the measurements stored on this device."}
              </p>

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
                      className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
                <Link
                  to="/"
                  className="font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  Continue without an account
                </Link>
                <span className="text-muted-foreground">Data stays in this browser</span>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
