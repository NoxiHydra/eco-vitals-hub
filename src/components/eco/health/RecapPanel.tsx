import { CalendarRange, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";

import { buildWeekSummary, type WeekHighlight } from "@/lib/eco/health/analytics";
import { useHealth } from "@/lib/eco/health/provider";
import { formatIsoDate, scaleLabel } from "@/lib/eco/health/types";
import { useEco } from "@/lib/eco/provider";
import { cn } from "@/lib/utils";

const TONE_STYLES: Record<WeekHighlight["tone"], { dot: string; icon: typeof Minus }> = {
  good: { dot: "bg-status-normal", icon: TrendingUp },
  watch: { dot: "bg-status-change", icon: TrendingDown },
  neutral: { dot: "bg-muted-foreground/60", icon: Minus },
};

function deltaText(current: number | null, previous: number | null, unit: string): string | null {
  if (current === null || previous === null) return null;
  const delta = current - previous;
  if (Math.abs(delta) < 0.05) return "About the same as the week before";
  return `${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(1)} ${unit} vs the week before`;
}

export function RecapPanel() {
  const { records, baseline } = useEco();
  const { checkins, symptoms } = useHealth();
  const [weekOffset, setWeekOffset] = useState<0 | -1>(0);

  const summary = useMemo(
    () => buildWeekSummary({ records, baseline, checkins, symptoms }, weekOffset),
    [records, baseline, checkins, symptoms, weekOffset],
  );

  const averages: {
    label: string;
    value: string;
    sub: string;
    delta: string | null;
    key: "sleepHours" | "sleepQuality" | "energy" | "stress" | "mood";
  }[] = [
    {
      label: "Sleep",
      key: "sleepHours",
      value:
        summary.averages.sleepHours !== null ? `${summary.averages.sleepHours.toFixed(1)} h` : "—",
      sub: "average per night",
      delta: deltaText(summary.averages.sleepHours, summary.previousAverages.sleepHours, "h"),
    },
    {
      label: "Sleep quality",
      key: "sleepQuality",
      value:
        summary.averages.sleepQuality !== null
          ? `${summary.averages.sleepQuality.toFixed(1)}/5`
          : "—",
      sub:
        summary.averages.sleepQuality !== null
          ? scaleLabel("sleepQuality", summary.averages.sleepQuality)
          : "no check-ins",
      delta: deltaText(summary.averages.sleepQuality, summary.previousAverages.sleepQuality, "/5"),
    },
    {
      label: "Energy",
      key: "energy",
      value: summary.averages.energy !== null ? `${summary.averages.energy.toFixed(1)}/5` : "—",
      sub:
        summary.averages.energy !== null
          ? scaleLabel("energy", summary.averages.energy)
          : "no check-ins",
      delta: deltaText(summary.averages.energy, summary.previousAverages.energy, "/5"),
    },
    {
      label: "Stress",
      key: "stress",
      value: summary.averages.stress !== null ? `${summary.averages.stress.toFixed(1)}/5` : "—",
      sub:
        summary.averages.stress !== null
          ? scaleLabel("stress", summary.averages.stress)
          : "no check-ins",
      delta: deltaText(summary.averages.stress, summary.previousAverages.stress, "/5"),
    },
    {
      label: "Mood",
      key: "mood",
      value: summary.averages.mood !== null ? `${summary.averages.mood.toFixed(1)}/5` : "—",
      sub:
        summary.averages.mood !== null ? scaleLabel("mood", summary.averages.mood) : "no check-ins",
      delta: deltaText(summary.averages.mood, summary.previousAverages.mood, "/5"),
    },
  ];

  return (
    <section aria-labelledby="recap-heading" className="flex flex-col gap-4">
      <header className="glass-panel relative p-5 sm:p-6">
        <div className="relative flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
          <div className="min-w-0 max-w-2xl">
            <h2 id="recap-heading" className="font-display text-2xl font-medium tracking-tight">
              Weekly recap
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              A calm look back at the week: average sleep, how you felt, and anything that sat
              outside your usual range. A fresh recap is ready every Sunday evening.
            </p>
          </div>
          <div
            role="group"
            aria-label="Choose a week"
            className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--glass-chip-bg)] p-1"
          >
            {([0, -1] as const).map((offset) => (
              <button
                key={offset}
                type="button"
                aria-pressed={weekOffset === offset}
                onClick={() => setWeekOffset(offset)}
                className={cn(
                  "cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  weekOffset === offset
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {offset === 0 ? "This week" : "Last week"}
              </button>
            ))}
          </div>
        </div>
        <p className="relative mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarRange className="size-3.5" aria-hidden />
          {summary.title} · {formatIsoDate(summary.start)} – {formatIsoDate(summary.end)}
          {weekOffset === 0 ? " · still in progress" : ""}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <article className="glass-panel relative p-5 sm:p-6">
          <h3 className="relative font-display text-lg font-medium tracking-tight">Highlights</h3>
          <ul className="relative mt-4 flex flex-col gap-3">
            {summary.highlights.map((highlight) => {
              const tone = TONE_STYLES[highlight.tone];
              const Icon = tone.icon;
              return (
                <li key={highlight.text} className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-background",
                      tone.dot,
                    )}
                    aria-hidden
                  >
                    <Icon className="size-3.5" />
                  </span>
                  <p className="text-sm leading-relaxed">{highlight.text}</p>
                </li>
              );
            })}
          </ul>
          <p className="relative mt-5 text-xs leading-relaxed text-muted-foreground">
            {summary.daysTracked} day{summary.daysTracked === 1 ? "" : "s"} with readings,{" "}
            {summary.readingsLogged} individual readings and {summary.checkinDays} check-in
            {summary.checkinDays === 1 ? "" : "s"} counted for this week.
          </p>
        </article>

        <article className="glass-panel relative p-5 sm:p-6">
          <h3 className="relative font-display text-lg font-medium tracking-tight">Averages</h3>
          <dl className="relative mt-4 grid gap-3 sm:grid-cols-2">
            {averages.map((item) => (
              <div key={item.key} className="glass-tile p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {item.label}
                </dt>
                <dd className="mt-1">
                  <span className="font-display text-2xl font-medium tabular-nums">
                    {item.value}
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground">{item.sub}</span>
                </dd>
                {item.delta ? (
                  <dd className="mt-1.5 text-xs text-muted-foreground">{item.delta}</dd>
                ) : (
                  <dd className="mt-1.5 text-xs text-muted-foreground">
                    {item.value === "—" ? "Not logged this week" : "No previous week to compare"}
                  </dd>
                )}
              </div>
            ))}
          </dl>
          <p className="relative mt-4 text-xs leading-relaxed text-muted-foreground">
            Averages come only from days you logged. Changes are shown against the week before so
            you can see direction, not just a single number.
          </p>
        </article>
      </div>
    </section>
  );
}
