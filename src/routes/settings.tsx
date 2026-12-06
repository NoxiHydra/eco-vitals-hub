import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, Mic, Palette, ShieldCheck, UserRound, Watch } from "lucide-react";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/eco/AppShell";
import { ThemeToggle } from "@/components/eco/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/eco/theme";
import { voiceCaptureSupported as detectVoiceSupport } from "@/lib/eco/voice";

const TITLE = "Settings — EcoVitals 2.0 preferences and privacy";
const DESCRIPTION =
  "Review EcoVitals appearance, voice availability, data handling, and current device capabilities.";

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
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    setVoiceAvailable(detectVoiceSupport());
  }, []);

  return (
    <AppShell
      title="Settings"
      subtitle="Your appearance, voice availability, and how EcoVitals handles your information."
    >
      <div className="max-w-4xl space-y-6">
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
                Dark mode is selected. You can switch themes at any time.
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
                Measurements stay in this browser unless you choose a feature that needs them.
              </p>
            </div>
          </div>
          <dl className="mt-5 divide-y divide-border border-t border-border">
            <div className="py-4 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-sm font-semibold">Vitals and BMI</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground sm:mt-0">
                Saved in this browser on this device.
              </dd>
            </div>
            <div className="py-4 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-sm font-semibold">AI assistant</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground sm:mt-0">
                Your question and the EcoVitals measurements needed for context are sent to the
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
              <p className="mt-2 text-sm text-muted-foreground">Profile controls are not available.</p>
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