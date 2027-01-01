import { ChevronDown, Loader2, Plus, Stethoscope, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { compareSymptomWithVitals } from "@/lib/eco/health/analytics";
import { useHealth } from "@/lib/eco/health/provider";
import {
  SEVERITY_LABELS,
  formatIsoDate,
  scaleLabel,
  severityLabel,
  todayIso,
  type Symptom,
} from "@/lib/eco/health/types";
import { useEco } from "@/lib/eco/provider";
import { formatMetricValue } from "@/lib/eco/types";
import { cn } from "@/lib/utils";

function severityChip(severity: number): string {
  if (severity >= 4) return "bg-status-important-soft text-status-important";
  if (severity === 3) return "bg-status-change-soft text-status-change";
  return "bg-muted text-muted-foreground";
}

function SymptomItem({
  symptom,
  onDelete,
}: {
  symptom: Symptom;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const { records, baseline } = useEco();
  const { checkins } = useHealth();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const panelId = useId();

  const comparison = compareSymptomWithVitals(symptom, records, baseline, checkins);
  const notes = symptom.notes?.trim();
  const duration =
    typeof symptom.durationDays === "number"
      ? `lasted ${symptom.durationDays} day${symptom.durationDays === 1 ? "" : "s"}`
      : "ongoing or duration not set";

  async function handleDelete() {
    setBusy(true);
    const ok = await onDelete(symptom.id);
    setBusy(false);
    if (ok) toast.success("Symptom removed.");
    else toast.error("Couldn't remove that symptom.");
  }

  return (
    <li className="glass-tile p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-lg font-medium leading-tight">{symptom.name}</p>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                severityChip(symptom.severity),
              )}
            >
              {symptom.severity}/5 · {severityLabel(symptom.severity)}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Started {formatIsoDate(symptom.startedOn)} · {duration}
          </p>
          {notes ? (
            <p className="mt-2 rounded-xl bg-muted/60 px-3 py-2 text-sm leading-relaxed">{notes}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {open ? "Hide comparison" : "Compare readings"}
            <ChevronDown
              className={cn("size-3.5 transition-transform", open && "rotate-180")}
              aria-hidden
            />
          </button>
          {confirming ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                Keep
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => void handleDelete()}
                disabled={busy}
              >
                {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                Delete
              </Button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Delete symptom ${symptom.name}`}
              className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>

      {open ? (
        <div id={panelId} className="mt-4 rounded-2xl bg-muted/50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {comparison.days === 1
              ? `Readings on ${formatIsoDate(comparison.from)}`
              : `Readings ${formatIsoDate(comparison.from)} – ${formatIsoDate(comparison.to)}`}{" "}
            vs your usual
          </p>
          {comparison.metrics.length === 0 && comparison.checkin.days === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              No readings or check-ins were logged during these days, so there is nothing to compare
              yet.
            </p>
          ) : (
            <ul className="mt-2.5 flex flex-col gap-1.5 text-sm">
              {comparison.metrics.map((metric) => {
                const pct = Math.round(metric.diffPct);
                return (
                  <li key={metric.key} className="tabular-nums">
                    {metric.label}:{" "}
                    <span className="font-semibold">
                      {formatMetricValue(metric.key, metric.average)} {metric.unit}
                    </span>{" "}
                    vs your usual {formatMetricValue(metric.key, metric.baseline)} {metric.unit}{" "}
                    <span className="text-muted-foreground">
                      ({pct >= 0 ? "+" : ""}
                      {pct}% · {metric.samples} reading{metric.samples === 1 ? "" : "s"})
                    </span>
                  </li>
                );
              })}
              {comparison.checkin.days > 0 ? (
                <li>
                  Check-ins during these days:{" "}
                  {[
                    comparison.checkin.energy !== null
                      ? `Energy ${comparison.checkin.energy.toFixed(1)}/5 (${scaleLabel("energy", comparison.checkin.energy)})`
                      : null,
                    comparison.checkin.stress !== null
                      ? `Stress ${comparison.checkin.stress.toFixed(1)}/5 (${scaleLabel("stress", comparison.checkin.stress)})`
                      : null,
                    comparison.checkin.sleepQuality !== null
                      ? `Sleep quality ${comparison.checkin.sleepQuality.toFixed(1)}/5`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </li>
              ) : null}
            </ul>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Shown for reflection only. Things that happen on the same days can be unrelated — this
            comparison does not show that one caused the other.
          </p>
        </div>
      ) : null}
    </li>
  );
}

export function SymptomPanel() {
  const { symptoms, addSymptom, removeSymptom } = useHealth();
  const today = todayIso();
  const [name, setName] = useState("");
  const [startedOn, setStartedOn] = useState(today);
  const [durationDays, setDurationDays] = useState("");
  const [severity, setSeverity] = useState(3);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Give the symptom a short name.");
      return;
    }
    if (!startedOn) {
      toast.error("Choose the day the symptom started.");
      return;
    }
    if (startedOn > today) {
      toast.error("A symptom cannot start in the future.");
      return;
    }
    let parsedDuration: number | undefined;
    if (durationDays.trim() !== "") {
      const value = Number(durationDays);
      if (!Number.isInteger(value) || value < 0 || value > 365) {
        toast.error("Duration should be a whole number of days between 0 and 365.");
        return;
      }
      parsedDuration = value;
    }
    setSaving(true);
    const ok = await addSymptom({
      name,
      severity,
      startedOn,
      durationDays: parsedDuration,
      notes,
    });
    setSaving(false);
    if (ok) {
      toast.success("Symptom logged.");
      setName("");
      setDurationDays("");
      setNotes("");
      setSeverity(3);
    } else {
      toast.error("Couldn't save that symptom. Please try again.");
    }
  }

  return (
    <section
      aria-labelledby="symptoms-heading"
      className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
    >
      <form onSubmit={handleSubmit} className="glass-panel relative h-fit p-5 sm:p-6" noValidate>
        <div className="relative">
          <h2 id="symptoms-heading" className="font-display text-2xl font-medium tracking-tight">
            Log a symptom
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Pain, low mood, dizziness, a headache — anything the sensors do not capture. You can
            compare it with your readings afterwards.
          </p>

          <div className="mt-5 flex flex-col gap-2">
            <Label htmlFor="symptom-name">Symptom</Label>
            <Input
              id="symptom-name"
              maxLength={120}
              placeholder="e.g. Headache"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="symptom-start">Started on</Label>
              <Input
                id="symptom-start"
                type="date"
                value={startedOn}
                max={today}
                onChange={(event) => setStartedOn(event.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="symptom-duration">Duration in days</Label>
              <Input
                id="symptom-duration"
                type="number"
                inputMode="numeric"
                min={0}
                max={365}
                step={1}
                placeholder="Optional"
                value={durationDays}
                onChange={(event) => setDurationDays(event.target.value)}
              />
            </div>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Leave duration blank if the symptom is ongoing or you are unsure.
          </p>

          <div className="mt-5">
            <div className="flex items-baseline justify-between gap-3">
              <span id="symptom-severity-label" className="text-sm font-medium">
                How strong was it?
              </span>
              <span className="text-xs text-muted-foreground">
                {severity}/5 · {SEVERITY_LABELS[severity - 1]}
              </span>
            </div>
            <div
              role="radiogroup"
              aria-labelledby="symptom-severity-label"
              className="mt-2 grid grid-cols-5 gap-1.5"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={severity === n}
                  aria-label={`${n} of 5, ${SEVERITY_LABELS[n - 1]}`}
                  onClick={() => setSeverity(n)}
                  className={cn(
                    "h-10 rounded-xl text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    severity === n
                      ? "bg-foreground text-background"
                      : "bg-[var(--glass-chip-bg)] text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
              <span>{SEVERITY_LABELS[0]}</span>
              <span>{SEVERITY_LABELS[4]}</span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <Label htmlFor="symptom-notes">Anything else worth remembering</Label>
            <Textarea
              id="symptom-notes"
              rows={3}
              maxLength={1000}
              placeholder="Where it was, what it felt like, what you tried."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <div className="mt-5">
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Plus className="size-4" aria-hidden />
              )}
              Log symptom
            </Button>
          </div>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <div className="glass-panel relative p-5 sm:p-6">
          <div className="relative flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-medium tracking-tight">Symptom history</h3>
            <span className="text-xs text-muted-foreground">
              {symptoms.length === 0 ? "None logged" : `${symptoms.length} logged`}
            </span>
          </div>
          {symptoms.length === 0 ? (
            <p className="relative mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
              <Stethoscope className="mt-0.5 size-4 shrink-0" aria-hidden />
              Nothing logged yet. When something does come up, logging it here keeps a clear record
              you can bring to a doctor — alongside your daily readings.
            </p>
          ) : (
            <ul className="relative mt-4 flex flex-col gap-3">
              {symptoms.map((symptom) => (
                <SymptomItem key={symptom.id} symptom={symptom} onDelete={removeSymptom} />
              ))}
            </ul>
          )}
        </div>
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          Symptom notes are your own observations. Aurollis does not diagnose what they mean and
          will suggest talking to a professional when something worries you.
        </p>
      </div>
    </section>
  );
}
