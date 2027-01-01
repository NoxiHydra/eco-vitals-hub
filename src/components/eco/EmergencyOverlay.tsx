import {
  AlertTriangle,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Siren,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEmergency } from "@/lib/eco/emergency-provider";
import { speak, stopSpeaking } from "@/lib/eco/speech";

const CONTACT_KEY = "ecovitals:trustedContact";

const SOURCE_LABEL: Record<string, string> = {
  voice: "voice command",
  handsfree: "Hands-Free voice",
  watch: "SmartAid Watch",
  manual: "manual button",
};

const STEPS = [
  "Stay where you are if it is safe. Do not move an injured person unless they are in danger.",
  "Keep the phone with you and stay on the line once help answers.",
  "If someone is nearby, ask them to stay with you.",
  "Do not take medication or food unless a professional tells you to.",
];

export function EmergencyOverlay() {
  const {
    phase,
    record,
    fix,
    locationNote,
    saveError,
    source,
    cancel,
    retryLocation,
    healthSnapshot,
  } = useEmergency();
  const [contact, setContact] = useState("");
  const [editContact, setEditContact] = useState(false);
  const [spokenFor, setSpokenFor] = useState<string | null>(null);

  useEffect(() => {
    if (typeof localStorage === "undefined") return;
    setContact(localStorage.getItem(CONTACT_KEY) ?? "");
  }, []);

  useEffect(() => {
    if (phase !== "active" || !record || spokenFor === record.id) return;
    setSpokenFor(record.id);
    speak(
      "Emergency mode is on. Your location and health summary are saved. Stay where you are if it is safe, and call your local emergency number if anyone is in danger.",
      { force: true, onError: () => undefined },
    );
  }, [phase, record, spokenFor]);

  useEffect(() => {
    if (phase === "idle") {
      stopSpeaking();
      setSpokenFor(null);
    }
  }, [phase]);

  if (phase === "idle") return null;

  const latest = healthSnapshot["latestDay"] as {
    date: string;
    sleepHours: number | null;
    steps: number | null;
    waterMl: number | null;
    restingHr: number | null;
  } | null;

  function saveContact() {
    localStorage.setItem(CONTACT_KEY, contact.trim());
    setEditContact(false);
  }

  function confirmAndOpen(href: string, message: string) {
    if (!window.confirm(message)) return;
    window.location.href = href;
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Emergency mode"
      className="fixed inset-0 z-[100] overflow-y-auto bg-background/80 p-4 backdrop-blur-[18px] sm:p-6"
    >
      <div className="glass-strong mx-auto max-w-3xl rounded-3xl border-status-important/45 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="eco-pulse-ring grid size-11 place-items-center rounded-full bg-status-important/15 text-status-important">
              <Siren className="size-6" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold text-status-important">
                Emergency Mode
              </h2>
              <p className="text-sm text-muted-foreground">
                {phase === "activating"
                  ? "Getting your location and saving the record…"
                  : `Activated by ${SOURCE_LABEL[source ?? "manual"]}.`}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => void cancel()}
            className="border-2"
            aria-label="Cancel emergency"
          >
            <X className="size-4" aria-hidden /> Cancel emergency
          </Button>
        </div>

        {phase === "activating" ? (
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Preparing your emergency record…
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <section className="glass-tile p-4">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <MapPin className="size-4 text-status-important" aria-hidden /> Location
              </h3>
              {fix ? (
                <>
                  <p className="mt-2 text-sm">{fix.label}</p>
                  <a
                    className="mt-1 inline-block text-xs font-semibold text-primary underline"
                    href={`https://www.openstreetmap.org/?mlat=${fix.lat}&mlon=${fix.lon}#map=17/${fix.lat}/${fix.lon}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open map
                  </a>
                </>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {locationNote ?? "No location captured."}
                  </p>
                  <Button variant="outline" onClick={() => void retryLocation()}>
                    Try location again
                  </Button>
                </div>
              )}
            </section>

            <section className="glass-tile p-4">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <ShieldCheck className="size-4 text-primary" aria-hidden /> Health summary shared
              </h3>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                <li>Pattern status: {String(healthSnapshot["patternStatus"] ?? "unknown")}</li>
                <li>Days logged: {String(healthSnapshot["daysLogged"] ?? 0)}</li>
                {latest ? (
                  <li>
                    Latest day ({latest.date}): resting HR {latest.restingHr ?? "n/a"} BPM, sleep{" "}
                    {latest.sleepHours ?? "n/a"} h, steps {latest.steps ?? "n/a"}
                  </li>
                ) : (
                  <li>No daily measurements logged yet.</li>
                )}
              </ul>
            </section>

            <section className="glass-tile p-4 md:col-span-2">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <AlertTriangle className="size-4 text-status-important" aria-hidden /> What to do
                now
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                {STEPS.map((s) => (
                  <li key={s} className="flex gap-2">
                    <span
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-status-important"
                      aria-hidden
                    />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-tile p-4 md:col-span-2">
              <h3 className="font-display text-sm font-bold">Emergency options</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button
                  onClick={() =>
                    confirmAndOpen(
                      "tel:112",
                      "This will start a real phone call to emergency services (112). Continue?",
                    )
                  }
                >
                  <Phone className="size-4" aria-hidden /> Call emergency services
                </Button>
                <Button
                  variant="outline"
                  disabled={!contact.trim()}
                  onClick={() =>
                    confirmAndOpen(
                      `sms:${contact.trim()}?body=${encodeURIComponent(
                        `Aurollis emergency ${record?.code ?? ""}. Location: ${fix?.label ?? "unknown"}.`,
                      )}`,
                      `This will open a message to ${contact.trim()}. Continue?`,
                    )
                  }
                >
                  <UserRound className="size-4" aria-hidden /> Message trusted contact
                </Button>
                <Button variant="outline" onClick={() => setEditContact((v) => !v)}>
                  {contact.trim() ? "Change contact" : "Add trusted contact"}
                </Button>
              </div>
              {editContact ? (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="trusted"
                      className="text-xs font-semibold text-muted-foreground"
                    >
                      Trusted contact number
                    </Label>
                    <Input
                      id="trusted"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="+123456789"
                    />
                  </div>
                  <Button onClick={saveContact}>Save</Button>
                </div>
              ) : null}
            </section>

            <p className="md:col-span-2 text-xs leading-relaxed text-muted-foreground">
              Record {record?.code ?? "—"}
              {record?.simulated ? " (simulated — Demo Mode)" : ""} saved to the Aurollis emergency
              database and visible on the responder dashboard.{" "}
              {saveError
                ? `The record could not be saved (${saveError}) — call emergency services directly.`
                : "Aurollis does not contact emergency services for you; it prepares the information and you confirm every action."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
