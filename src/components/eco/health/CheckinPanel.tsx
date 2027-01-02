import { Loader2, NotebookPen, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useHealth } from "@/lib/eco/health/provider";
import {
  CHECKIN_SCALES,
  CHECKIN_SCALE_KEYS,
  formatIsoDate,
  scaleLabel,
  todayIso,
  type Checkin,
  type CheckinScaleKey,
} from "@/lib/eco/health/types";
import { cn } from "@/lib/utils";

interface ScaleState {
  sleepQuality: number | undefined;
  energy: number | undefined;
  stress: number | undefined;
  mood: number | undefined;
}

function scalesFromCheckin(checkin: Checkin | undefined): ScaleState {
  return {
    sleepQuality: checkin?.sleepQuality,
    energy: checkin?.energy,
    stress: checkin?.stress,
    mood: checkin?.mood,
  };
}

function ScaleField({
  fieldKey,
  value,
  onChange,
}: {
  fieldKey: CheckinScaleKey;
  value: number | undefined;
  onChange: (next: number | undefined) => void;
}) {
  const scale = CHECKIN_SCALES[fieldKey];
  const labelId = `checkin-${fieldKey}-label`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span id={labelId} className="text-sm font-medium">
          {scale.label}
        </span>
        <span className="text-xs text-muted-foreground">
          {value ? scaleLabel(fieldKey, value) : "Optional"}
        </span>
      </div>
      <div role="radiogroup" aria-labelledby={labelId} className="mt-2 grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${scale.label} ${n} of 5, ${scale.options[n - 1]}`}
            onClick={() => onChange(value === n ? undefined : n)}
            className={cn(
              "h-10 rounded-xl text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              value === n
                ? "bg-foreground text-background"
                : "bg-[var(--glass-chip-bg)] text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
        <span>{scale.low}</span>
        <span>{scale.high}</span>
      </div>
    </div>
  );
}

function CheckinHistoryItem({
  checkin,
  onDelete,
}: {
  checkin: Checkin;
  onDelete: (date: string) => Promise<boolean>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const parts: string[] = [];
  if (typeof checkin.sleepHours === "number")
    parts.push(`Sleep ${checkin.sleepHours.toFixed(1)} h`);
  for (const key of CHECKIN_SCALE_KEYS) {
    const value = checkin[key];
    if (typeof value === "number")
      parts.push(`${CHECKIN_SCALES[key].label} ${scaleLabel(key, value)}`);
  }
  const notes = checkin.notes?.trim();

  async function handleDelete() {
    setBusy(true);
    const ok = await onDelete(checkin.date);
    setBusy(false);
    if (ok) toast.success("Check-in removed.");
    else toast.error("Couldn't remove that check-in.");
  }

  return (
    <li className="glass-tile p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display font-medium">{formatIsoDate(checkin.date)}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {parts.length > 0 ? parts.join(" · ") : "Notes only"}
          </p>
          {notes ? (
            <p className="mt-2 rounded-xl bg-muted/60 px-3 py-2 text-sm leading-relaxed text-foreground/90">
              {notes}
            </p>
          ) : null}
        </div>
        {confirming ? (
          <span className="flex shrink-0 items-center gap-1.5">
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
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Delete check-in for ${formatIsoDate(checkin.date)}`}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
      </div>
    </li>
  );
}

export function CheckinPanel() {
  const { checkins, saveCheckin, removeCheckin, storageMode } = useHealth();
  const today = todayIso();
  const initialExisting = checkins.find((checkin) => checkin.date === today);

  const [date, setDate] = useState(today);
  const [editingExisting, setEditingExisting] = useState(Boolean(initialExisting));
  const [sleepHours, setSleepHours] = useState(
    initialExisting?.sleepHours !== undefined ? String(initialExisting.sleepHours) : "",
  );
  const [scales, setScales] = useState<ScaleState>(scalesFromCheckin(initialExisting));
  const [notes, setNotes] = useState(initialExisting?.notes ?? "");
  const [saving, setSaving] = useState(false);

  function applyDate(nextDate: string) {
    setDate(nextDate);
    if (!nextDate) return;
    const existing = checkins.find((checkin) => checkin.date === nextDate);
    setEditingExisting(Boolean(existing));
    setSleepHours(existing?.sleepHours !== undefined ? String(existing.sleepHours) : "");
    setScales(scalesFromCheckin(existing));
    setNotes(existing?.notes ?? "");
  }

  function updateScale(key: CheckinScaleKey, value: number | undefined) {
    setScales((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date) {
      toast.error("Choose the day this check-in is for.");
      return;
    }
    if (date > today) {
      toast.error("Check-ins can only be added for today or earlier.");
      return;
    }
    const parsedSleep = sleepHours.trim() === "" ? undefined : Number(sleepHours);
    if (
      parsedSleep !== undefined &&
      (!Number.isFinite(parsedSleep) || parsedSleep < 0 || parsedSleep > 24)
    ) {
      toast.error("Enter sleep hours between 0 and 24.");
      return;
    }
    const hasAny =
      parsedSleep !== undefined ||
      CHECKIN_SCALE_KEYS.some((key) => scales[key] !== undefined) ||
      notes.trim() !== "";
    if (!hasAny) {
      toast.error("Add at least one part of your check-in.");
      return;
    }

    setSaving(true);
    const ok = await saveCheckin({
      date,
      sleepHours: parsedSleep,
      sleepQuality: scales.sleepQuality,
      energy: scales.energy,
      stress: scales.stress,
      mood: scales.mood,
      notes,
    });
    setSaving(false);
    if (ok) {
      setEditingExisting(true);
      toast.success(editingExisting ? "Check-in updated." : "Today's check-in saved.");
    } else {
      toast.error("Couldn't save that check-in. Please try again.");
    }
  }

  const recent = checkins.slice(0, 7);
  const checkedInToday = checkins.some((checkin) => checkin.date === today);

  return (
    <section
      aria-labelledby="checkin-heading"
      className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
    >
      <form onSubmit={handleSubmit} className="glass-panel relative p-5 sm:p-6" noValidate>
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="checkin-heading" className="font-display text-2xl font-medium tracking-tight">
                Daily check-in
              </h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Forty seconds of reflection: how you slept and how today felt. These answers make
                your weekly recap and symptom comparisons meaningful.
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
                checkedInToday
                  ? "bg-status-normal-soft text-status-normal"
                  : "bg-status-change-soft text-status-change",
              )}
            >
              {checkedInToday ? "Checked in today" : "Not checked in today"}
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="checkin-date">Day</Label>
              <Input
                id="checkin-date"
                type="date"
                value={date}
                max={today}
                onChange={(event) => applyDate(event.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="checkin-sleep">Sleep last night (hours)</Label>
              <Input
                id="checkin-sleep"
                type="number"
                inputMode="decimal"
                min={0}
                max={24}
                step={0.1}
                placeholder="e.g. 7.5"
                value={sleepHours}
                onChange={(event) => setSleepHours(event.target.value)}
              />
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {CHECKIN_SCALE_KEYS.map((key) => (
              <ScaleField
                key={key}
                fieldKey={key}
                value={scales[key]}
                onChange={(value) => updateScale(key, value)}
              />
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <Label htmlFor="checkin-notes">Notes for your future self</Label>
            <Textarea
              id="checkin-notes"
              rows={3}
              maxLength={2000}
              placeholder="Anything unusual today — travel, a late night, a stressful meeting, a new symptom?"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {notes.length}/2000 · Notes show up in your timeline and health report.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <NotebookPen className="size-4" aria-hidden />
              )}
              {editingExisting ? "Update check-in" : "Save check-in"}
            </Button>
            {editingExisting ? (
              <span className="text-xs text-muted-foreground">
                Editing the check-in for {formatIsoDate(date)}.
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            {storageMode === "account"
              ? "Saved to your account so it follows you across devices."
              : "Saved on this device only. Sign in to sync check-ins to your account."}
          </p>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <div className="glass-panel relative p-5">
          <div className="relative flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-medium tracking-tight">Recent check-ins</h3>
            <span className="text-xs text-muted-foreground">
              {checkins.length === 0 ? "None yet" : `${checkins.length} total`}
            </span>
          </div>
          {recent.length === 0 ? (
            <p className="relative mt-3 text-sm leading-relaxed text-muted-foreground">
              No check-ins yet. Your first one takes under a minute and sets the tone for your
              weekly recap.
            </p>
          ) : (
            <ul className="relative mt-4 flex flex-col gap-2.5">
              {recent.map((checkin) => (
                <CheckinHistoryItem key={checkin.date} checkin={checkin} onDelete={removeCheckin} />
              ))}
            </ul>
          )}
        </div>
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          Check-ins are personal reflections, not measurements. They are never treated as a
          diagnosis or used to score your health.
        </p>
      </div>
    </section>
  );
}
