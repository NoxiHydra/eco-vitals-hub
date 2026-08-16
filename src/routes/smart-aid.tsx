import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, LifeBuoy } from "lucide-react";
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
import { useEco } from "@/lib/eco/provider";

const TITLE = "Smart Aid — report an emergency and get safe guidance";
const DESCRIPTION =
  "Log an emergency or environmental incident in EcoVitals Smart Aid and see calm, non-diagnostic first-response guidance.";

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

function SmartAidPage() {
  const { dataset, addAid, clearAid, demoMode } = useEco();
  const [form, setForm] = useState({ type: TYPES[0]!, location: "", description: "" });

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
  }

  const guidance = GUIDANCE[form.type] ?? GUIDANCE["default"]!;

  return (
    <AppShell
      title="Smart Aid"
      subtitle="Report an incident and get calm first-response guidance. Smart Aid never replaces emergency services."
    >
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="surface-card p-6">
          <h2 className="text-xl font-bold">Report an incident</h2>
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
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="description"
                className="text-xs font-semibold text-muted-foreground"
              >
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
          <div className="surface-card border-status-important/35 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-status-important" aria-hidden />
              <h2 className="font-display text-base font-bold">Immediate guidance</h2>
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
          <div className="surface-card p-5">
            <div className="flex items-center gap-2">
              <LifeBuoy className="size-4 text-primary" aria-hidden />
              <h2 className="font-display text-base font-bold">Saved reports</h2>
            </div>
            {dataset.aid.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No reports saved yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {dataset.aid.slice(0, 6).map((r) => (
                  <li key={r.id} className="rounded-lg border border-border p-3 text-sm">
                    <p className="font-semibold">{r.type}</p>
                    <p className="text-muted-foreground">{r.location}</p>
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