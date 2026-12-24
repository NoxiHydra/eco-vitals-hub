import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, Check, Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";

import { CheckInbox } from "@/components/eco/CheckInbox";
import { ThemeToggle } from "@/components/eco/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth/provider";
import {
  normalizeUsername,
  PASSWORD_MIN_LENGTH,
  USERNAME_RULE,
  validatePassword,
  validateUsername,
} from "@/lib/auth/username";

const TITLE = "Sign in or create an account — Aurollis";
const DESCRIPTION =
  "Sign in with your email or username, or create an Aurollis account to sync your measurements, BMI history and Smart Aid reports across devices.";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AuthMode = "signin" | "signup";

interface LoginSearch {
  mode?: "signup";
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch =>
    search["mode"] === "signup" ? { mode: "signup" } : {},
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

function LoginPage() {
  const { status, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();

  const [mode, setMode] = useState<AuthMode>(search.mode === "signup" ? "signup" : "signin");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  useEffect(() => {
    if (status === "signed-in") void navigate({ to: "/", replace: true });
  }, [status, navigate]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setNotice(null);
    setShowPassword(false);
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    // Enter during CJK IME composition confirms the candidate; never submit then.
    if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
      event.preventDefault();
    }
  }

  const usernameProblem = username ? validateUsername(username) : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setNotice(null);

    if (mode === "signin") {
      if (!identifier.trim() || !password) {
        setError("Enter your username or email and your password.");
        return;
      }
      setBusy(true);
      try {
        const result = await signIn(identifier, password);
        if (!result.ok) {
          setError(result.message ?? "Something went wrong on our side. Try again in a moment.");
          return;
        }
        toast.success("Signed in. Restoring your saved measurements…");
      } finally {
        setBusy(false);
      }
      return;
    }

    const normalizedUsername = normalizeUsername(username);
    const invalidUsername = validateUsername(normalizedUsername);
    if (invalidUsername) {
      setError(invalidUsername);
      return;
    }
    const invalidPassword = validatePassword(password);
    if (invalidPassword) {
      setError(invalidPassword);
      return;
    }
    const trimmedEmail = email.trim();
    if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Enter a valid email address, or leave email empty.");
      return;
    }

    setBusy(true);
    try {
      const result = await signUp({
        username: normalizedUsername,
        password,
        email: trimmedEmail,
        displayName,
      });

      if (!result.ok) {
        setError(result.message ?? "Something went wrong on our side. Try again in a moment.");
        return;
      }

      if (result.needsConfirmation) {
        setPendingEmail(trimmedEmail);
        setPassword("");
        return;
      }

      if (result.message) {
        switchMode("signin");
        setIdentifier(normalizedUsername);
        setNotice(result.message);
        setPassword("");
        return;
      }

      toast.success("Account created. Your measurements are syncing…");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col px-4 py-5 text-foreground sm:px-6 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link to="/" aria-label="Aurollis home" className="block w-36 sm:w-44">
          <img
            src="/aurollis-logo-light-transparent.png"
            alt="Aurollis — Understand Your Health. Earlier."
            className="w-full dark:hidden"
            width={1695}
            height={325}
          />
          <img
            src="/aurollis-logo-dark-transparent.png"
            alt="Aurollis — Understand Your Health. Earlier."
            className="hidden w-full dark:block"
            width={890}
            height={185}
          />
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center py-8">
        <section
          className="glass-strong eco-fade-up w-full max-w-[27rem] p-6 sm:p-8"
          aria-labelledby={pendingEmail ? undefined : "login-heading"}
        >
          {pendingEmail ? (
            <CheckInbox
              email={pendingEmail}
              onBackToSignIn={() => {
                setPendingEmail(null);
                switchMode("signin");
                setIdentifier(username.trim().toLowerCase());
              }}
              onUseDifferentEmail={() => {
                setPendingEmail(null);
                switchMode("signup");
              }}
            />
          ) : status === "unavailable" ? (
            <div>
              <span className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
                <ShieldAlert className="size-5" aria-hidden />
              </span>
              <h1 id="login-heading" className="mt-5 text-xl font-semibold tracking-tight">
                Accounts are unavailable right now
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We can&apos;t reach the account service from this browser. You can keep using
                Aurollis on this device — your measurements stay in this browser.
              </p>
              <Button className="mt-6 w-full" size="lg" asChild>
                <Link to="/">Continue to dashboard</Link>
              </Button>
            </div>
          ) : (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Aurollis account
              </p>
              <h1 id="login-heading" className="mt-2 text-2xl font-semibold tracking-tight">
                {mode === "signin" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {mode === "signin"
                  ? "Sign in with your email or username to load the measurements saved to your account."
                  : "A username and password is all you need — add an email if you want a confirmation link."}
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
                {mode === "signin" ? (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="login-identifier">Email or username</Label>
                    <Input
                      id="login-identifier"
                      name="identifier"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="you@example.com or yourname"
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      className="h-11 rounded-xl bg-background/50"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="signup-username">Username</Label>
                      <div className="relative">
                        <span
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
                          aria-hidden
                        >
                          @
                        </span>
                        <Input
                          id="signup-username"
                          name="username"
                          autoComplete="username"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="yourname"
                          value={username}
                          onChange={(event) =>
                            setUsername(
                              event.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9_]/g, "")
                                .slice(0, 20),
                            )
                          }
                          maxLength={20}
                          aria-invalid={Boolean(usernameProblem)}
                          aria-describedby="signup-username-help"
                          className="h-11 rounded-xl bg-background/50 pl-8 font-medium"
                        />
                      </div>
                      <p
                        id="signup-username-help"
                        className={
                          usernameProblem
                            ? "text-xs leading-relaxed text-destructive"
                            : "flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground"
                        }
                      >
                        {usernameProblem ? (
                          usernameProblem
                        ) : (
                          <>
                            <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                            <span>
                              Yours alone — once claimed, nobody else can use it. {USERNAME_RULE}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="signup-name">
                        Display name <span className="text-muted-foreground">(optional)</span>
                      </Label>
                      <Input
                        id="signup-name"
                        name="name"
                        autoComplete="name"
                        placeholder="How should Aurollis address you?"
                        value={displayName}
                        onChange={(event) => setDisplayName(event.target.value)}
                        maxLength={80}
                        className="h-11 rounded-xl bg-background/50"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="signup-email">
                        Email <span className="text-muted-foreground">(optional)</span>
                      </Label>
                      <Input
                        id="signup-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        aria-describedby="signup-email-help"
                        className="h-11 rounded-xl bg-background/50"
                      />
                      <p
                        id="signup-email-help"
                        className="text-xs leading-relaxed text-muted-foreground"
                      >
                        Add an email and we&apos;ll send a confirmation link. Leave it empty to
                        start right away with just your username and password.
                      </p>
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-2">
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      placeholder={
                        mode === "signin"
                          ? "Your password"
                          : `At least ${PASSWORD_MIN_LENGTH} characters`
                      }
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      aria-describedby={mode === "signup" ? "signup-password-help" : undefined}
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
                  {mode === "signup" && (
                    <p
                      id="signup-password-help"
                      className="text-xs leading-relaxed text-muted-foreground"
                    >
                      At least {PASSWORD_MIN_LENGTH} characters, including a letter and a number.
                    </p>
                  )}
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

                {notice && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm leading-relaxed text-foreground"
                  >
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    <span>{notice}</span>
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
                  : "We'll copy the measurements on this device into your new account once you're signed in."}
              </p>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  <ArrowLeft className="size-3.5" aria-hidden />
                  Back to dashboard
                </Link>
                {mode === "signin" ? (
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Create an account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Already have an account?
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <p className="mx-auto max-w-md text-center text-[11px] leading-relaxed text-muted-foreground">
        Aurollis compares your recent measurements with your own baseline. It is not a medical
        device.
      </p>
    </main>
  );
}
