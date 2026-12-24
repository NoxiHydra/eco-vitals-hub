import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bell,
  Loader2,
  LogOut,
  Mic,
  Palette,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Watch,
} from "lucide-react";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/eco/AppShell";
import { ThemeToggle } from "@/components/eco/ThemeToggle";
import { useAuthDialog } from "@/components/eco/AuthDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/provider";
import { useEco } from "@/lib/eco/provider";
import { useTheme } from "@/lib/eco/theme";
import { voiceCaptureSupported as detectVoiceSupport } from "@/lib/eco/voice";

const TITLE = "Settings — Aurollis preferences and privacy";
const DESCRIPTION =
  "Review Aurollis appearance, voice availability, data handling, and current device capabilities.";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { theme } = useTheme();
  const { status: authStatus, user, signOut } = useAuth();
  const { open: openAuth } = useAuthDialog();
  const { syncStatus, syncReady, retrySync } = useEco();
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null);

  const metadataName = user?.user_metadata?.["display_name"];
  const displayName = typeof metadataName === "string" ? metadataName.trim() : "";

  useEffect(() => {
    setVoiceAvailable(detectVoiceSupport());
  }, []);

  return (
    <AppShell
      title="Settings"
      subtitle="Your appearance, voice availability, and how Aurollis handles your information."
    >
      <div className="max-w-4xl space-y-6">
        <section className="glass-panel p-5 sm:p-6" aria-labelledby="account-heading">
          <div className="flex flex-wrap items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <UserRound className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="account-heading" className="font-display text-lg font-bold">
                Account
              </h2>
              {authStatus === "loading" ? (
                <p
                  className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"
                  role="status"
                >
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Checking your account…
                </p>
              ) : authStatus === "signed-in" && user ? (
                <>
                  <p className="mt-1 text-sm font-semibold">{displayName || "Signed in"}</p>
                  <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                  <p
                    className="mt-2 text-sm leading-relaxed text-muted-foreground"
                    role="status"
                    aria-live="polite"
                  >
                    {syncStatus === "synced"
                      ? "Your measurements, BMI history and Smart Aid reports are saved to your account and restored whenever you sign in."
                      : syncStatus === "loading"
                        ? "Restoring the measurements saved to your account…"
                        : syncStatus === "error"
                          ? syncReady
                            ? "Your last change couldn't be saved to your account. It's still on this device — make another change to try again."
                            : "We couldn't load your account data. Check your connection and try again."
                          : "This device keeps a copy of your account data."}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  You&apos;re using Aurollis on this device without an account. Sign in or create
                  one to save your measurements and restore them on any device.
                </p>
              )}
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {authStatus === "signed-in" && user ? (
                <>
                  {syncStatus === "error" && !syncReady && (
                    <Button type="button" variant="outline" size="sm" onClick={retrySync}>
                      <RefreshCw className="size-4" aria-hidden />
                      Retry
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void signOut();
                    }}
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </Button>
                </>
              ) : authStatus === "loading" ? null : (
                <Button size="sm" onClick={() => openAuth("signin")}>
                  Sign in or create account
                </Button>
              )}
            </div>
          </div>
        </section>

        <section className="glass-panel p-5 sm:p-6" aria-labelledby="appearance-heading">
          <div className="flex items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Palette className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="appearance-heading" className="font-display text-lg font-bold">
                Appearance
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {theme === "dark" ? "Dark mode is selected." : "Light mode is selected."} You can
                switch themes at any time.
              </p>
            </div>
            <ThemeToggle />
          </div>
          <p className="mt-4 pl-14 text-xs text-muted-foreground" aria-live="polite">
            Current theme: {theme === "dark" ? "Dark" : "Light"}
          </p>
        </section>

        <section className="glass-panel p-5 sm:p-6" aria-labelledby="voice-heading">
          <div className="flex items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Mic className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="voice-heading" className="font-display text-lg font-bold">
                Voice assistance
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {voiceAvailable === null
                  ? "Checking this browser…"
                  : voiceAvailable
                    ? "Voice recording is supported in this browser. Microphone permission may be required when you start."
                    : "Voice recording is not supported in this browser. Typed questions remain available."}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Audio is transcribed when you use voice features. Stop spoken replies or exit
                Hands-Free Mode from its floating control whenever you like.
              </p>
            </div>
            <span className="hidden size-9 place-items-center rounded-full bg-secondary text-muted-foreground sm:grid">
              {voiceAvailable ? "On" : "—"}
            </span>
          </div>
        </section>

        <section className="glass-panel p-5 sm:p-6" aria-labelledby="privacy-heading">
          <div className="flex items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id="privacy-heading" className="font-display text-lg font-bold">
                Data and privacy
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Measurements stay in this browser. When you&apos;re signed in, they also sync to
                your account so they&apos;re restored when you sign in on another device.
              </p>
            </div>
          </div>
          <dl className="mt-5 divide-y divide-border border-t border-border">
            <div className="py-4 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-sm font-semibold">Vitals and BMI</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground sm:mt-0">
                Saved in this browser on this device, and synced to your account while you&apos;re
                signed in.
              </dd>
            </div>
            <div className="py-4 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-sm font-semibold">AI assistant</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground sm:mt-0">
                Your question and the Aurollis measurements needed for context are sent to the
                assistant to prepare its reply.
              </dd>
            </div>
            <div className="py-4 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-sm font-semibold">Emergency assistance</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground sm:mt-0">
                Emergency details are shared only when an emergency flow is activated. Watch
                connectivity remains simulated and does not indicate real hardware.
              </dd>
            </div>
          </dl>
        </section>

        <section className="glass-panel p-5 sm:p-6" aria-labelledby="capabilities-heading">
          <h2 id="capabilities-heading" className="font-display text-lg font-bold">
            Account and devices
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="border-t border-border pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <UserRound className="size-4 text-muted-foreground" aria-hidden /> Profile
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {authStatus === "signed-in" && user
                  ? "Signed in — manage your session in the Account section above."
                  : "Sign in or create an account in the Account section above."}
              </p>
            </div>
            <div className="border-t border-border pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="size-4 text-muted-foreground" aria-hidden /> Notifications
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Notification preferences are not available.
              </p>
            </div>
            <div className="border-t border-border pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Watch className="size-4 text-muted-foreground" aria-hidden /> Connected devices
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                No verified wearable is connected. Watch support is simulated in Smart Aid.
              </p>
            </div>
          </div>
          <Button className="mt-5" variant="outline" asChild>
            <Link to="/smart-aid">Open Smart Aid</Link>
          </Button>
        </section>
      </div>
    </AppShell>
  );
}
