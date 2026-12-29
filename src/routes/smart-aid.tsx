import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, LifeBuoy, LocateFixed, MapPin, Mic, Siren, Watch } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/eco/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useEmergency } from "@/lib/eco/emergency-provider";
import { useEco } from "@/lib/eco/provider";
import { emitWatchSos } from "@/lib/eco/watchBridge";

const TITLE = "Smart Aid — report an emergency and get safe guidance";
const DESCRIPTION =
  "Log an emergency or environmental incident in Aurollis Smart Aid and see calm, non-diagnostic first-response guidance.";

export const Route = createFileRoute("/smart-aid")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: SmartAidPage,
});

const TYPES = [
  "Medical emergency",
  "Flood",
  "Fire",
  "Earthquake",
  "Extreme heat",
  "Air quality / smoke",
  "Other",
];

const GUIDANCE: Record<string, string[]> = {
  default: [
    "Move to a safe place before doing anything else.",
    "Call your local emergency number if anyone is in danger.",
    "Tell a trusted adult or neighbour where you are.",
  ],
  "Medical emergency": [
    "Call local emergency services immediately.",
    "Keep the person still, warm and reassured.",
    "Do not give medication or food unless told to by a professional.",
  ],
  "Extreme heat": [
    "Get out of direct sun and into a cooler, ventilated space.",
    "Sip water steadily rather than in large amounts at once.",
    "Watch for dizziness, confusion or stopping sweating — those need urgent help.",
  ],
  "Air quality / smoke": [
    "Close windows and stay indoors if the air outside is smoky.",
    "Avoid exercise outdoors until air quality improves.",
    "Anyone with breathing difficulty should get medical help promptly.",
  ],
};

interface GeoLocation {
  lat: number;
  lon: number;
  accuracy: number;
  label: string;
}

function SmartAidPage() {
  const { dataset, addAid, clearAid, demoMode } = useEco();
  const { activate, phase, sentinelOn, sentinelSupported, toggleSentinel } = useEmergency();
  const [form, setForm] = useState({ type: TYPES[0]!, location: "", description: "" });
  const [geo, setGeo] = useState<GeoLocation | null>(null);
  const [locating, setLocating] = useState(false);

  function activateEmergencyMode() {
    const confirmed = window.confirm(
      "This opens Emergency Mode: your location and a health summary are saved as an emergency record. Calling, messaging and sharing still ask for your confirmation. Continue?",
    );
    if (!confirmed) return;
    void activate("manual");
  }

  function detectLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Location is not available on this device or browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const label = `${latitude.toFixed(5)}, ${longitude.toFixed(5)} (±${Math.round(accuracy)} m)`;
        setGeo({ lat: latitude, lon: longitude, accuracy, label });
        setForm((prev) => ({
          ...prev,
          location: prev.location.trim() || label,
        }));
        setLocating(false);
        toast.success("Current location detected and filled in.");
      },
      (err) => {
        setLocating(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Enable it in your browser settings."
            : err.code === err.POSITION_UNAVAILABLE
              ? "Your position could not be determined right now."
              : err.code === err.TIMEOUT
                ? "Location request timed out. Try again."
                : "Could not detect your location.";
        toast.error(msg);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  }

  function submit() {
    if (demoMode) {
      toast.error("Demo Mode is on. Exit demo to save real reports.");
      return;
    }
    if (!form.location.trim() || !form.description.trim()) {
      toast.error("Add a location and a short description.");
      return;
    }
    addAid({
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      type: form.type,
      location: form.location.trim(),
      description: form.description.trim(),
    });
    toast.success("Report saved on this device.");
    setForm({ ...form, location: "", description: "" });
    setGeo(null);
  }

  const guidance = GUIDANCE[form.type] ?? GUIDANCE["default"]!;

  return (
    <AppShell
      title="Smart Aid"
      subtitle="Report an incident and get calm first-response guidance. Smart Aid never replaces emergency services."
    >
      <section aria-label="Emergency Mode" className="mesh-card mesh-rose mb-6 rounded-[32px] p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="eco-pulse-ring grid size-11 shrink-0 place-items-center rounded-full bg-white/20 text-white">
            <Siren className="size-5" aria-hidden />
          </span>
          <div className="min-w-56 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/75">
              Urgent help
            </p>
            <h2 className="mt-1 font-display text-lg font-medium tracking-tight text-white">
              Emergency Mode
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Saves your location and a health summary as an emergency record for the responder
              dashboard. Calling, messaging and sharing always ask for your confirmation first.
            </p>
          </div>
          <Button onClick={activateEmergencyMode} disabled={phase !== "idle"}>
            <Siren className="size-4" aria-hidden />
            Activate Emergency Mode
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="outline" onClick={toggleSentinel} disabled={!sentinelSupported}>
            <Mic className="size-4" aria-hidden />
            {sentinelOn ? "Voice SOS: listening…" : "Enable voice SOS"}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              emitWatchSos({ transport: "simulated", deviceName: "Demo watch" });
            }}
            disabled={phase !== "idle"}
          >
            <Watch className="size-4" aria-hidden />
            Simulate watch SOS
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {sentinelSupported
            ? 'Voice SOS listens for "Aurollis, I need help" while it is on.'
            : "Voice SOS is not supported in this browser."}{" "}
          The watch button simulates a future SmartAid Watch — no hardware is connected. The
          hands-free mic (bottom right) answers voice questions on every page.
        </p>
      </section>

      <section
        className="mesh-card mesh-frost mb-6 rounded-[32px] p-6"
        aria-label="Smart Aid Watch"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-foreground/10 text-foreground">
              <Watch className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-lg font-medium tracking-tight">Smart Aid Watch</h2>
              <p className="text-sm text-muted-foreground">Wearable emergency support</p>
            </div>
          </div>
          <span className="glass-chip px-3.5 py-1.5 text-xs text-muted-foreground">
            No watch connected
          </span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Watch connectivity and live wearable health data are not available yet. The simulated
          watch SOS above is for testing only.
        </p>
      </section>
      <section className="glass-panel mb-6 p-6" aria-label="Emergency response network">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Emergency response network
        </p>
        <h2 className="mt-2 font-display text-xl font-medium tracking-tight">
          Know what happens next
        </h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="glass-tile p-4">
            <p className="font-medium">1. Save a report</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Incident reports on this page are saved on this device.
            </p>
          </div>
          <div className="glass-tile p-4">
            <p className="font-medium">2. Contact emergency services</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Call your local emergency number directly when someone is in danger.
            </p>
          </div>
          <div className="glass-tile p-4">
            <p className="font-medium">3. Department response</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Automatic routing and department receipt are not confirmed for these reports.
            </p>
          </div>
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="glass-panel p-6">
          <h2 className="font-display text-xl font-medium tracking-tight">Report an incident</h2>
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="type" className="text-xs font-semibold text-muted-foreground">
                Type
              </Label>
              <Select
                value={form.type}
                onValueChange={(value) => setForm({ ...form, type: value })}
              >
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="location" className="text-xs font-semibold text-muted-foreground">
                Location
              </Label>
              <Input
                id="location"
                value={form.location}
                placeholder="Street, area or landmark"
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
              <button
                type="button"
                onClick={detectLocation}
                disabled={locating}
                className="glass-chip mt-1.5 inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-semibold text-primary transition-all hover:-translate-y-0.5 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LocateFixed className={`size-3.5 ${locating ? "animate-spin" : ""}`} aria-hidden />
                {locating ? "Detecting…" : "Detect my current location"}
              </button>
              {geo ? (
                <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="mt-0.5 size-3 shrink-0 text-primary" aria-hidden />
                  Detected: {geo.label}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs font-semibold text-muted-foreground">
                What is happening?
              </Label>
              <Textarea
                id="description"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button onClick={submit}>Save report</Button>
              <Button
                variant="outline"
                onClick={() => {
                  clearAid();
                  toast.success("Reports cleared.");
                }}
              >
                Clear reports
              </Button>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="mesh-card mesh-frost mesh-status-important p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-status-important" aria-hidden />
              <h2 className="font-display text-base font-medium tracking-tight">
                Immediate guidance
              </h2>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {guidance.map((g) => (
                <li key={g} className="flex gap-2">
                  <span
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-status-important"
                    aria-hidden
                  />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="glass-panel p-5">
            <div className="flex items-center gap-2">
              <LifeBuoy className="size-4 text-primary" aria-hidden />
              <h2 className="font-display text-base font-medium tracking-tight">Saved reports</h2>
            </div>
            {dataset.aid.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No reports saved yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {dataset.aid.slice(0, 6).map((r) => (
                  <li key={r.id} className="glass-tile p-3 text-sm">
                    <p className="font-semibold">{r.type}</p>
                    <p className="flex items-start gap-1 text-muted-foreground">
                      <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden />
                      {r.location}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(r.date).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
