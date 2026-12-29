import { useState } from "react";

import { TickMeter, type TickTone } from "./TickMeter";
import type { PatternResult } from "@/lib/eco/patterns";
import { METRICS } from "@/lib/eco/types";

const TONE_TEXT = (level: string) =>
  level === "significant"
    ? "text-status-important"
    : level === "mild"
      ? "text-status-change"
      : "text-muted-foreground";

const TONE_TICK: Record<string, TickTone> = {
  significant: "important",
  mild: "change",
};

/**
 * Pattern Map — shows how each measurement fed the detected pattern.
 * Clicking a measurement explains its contribution.
 */
export function PatternMap({ pattern }: { pattern: PatternResult }) {
  const [selected, setSelected] = useState<string | null>(pattern.changes[0]?.key ?? null);
  const active = pattern.changes.find((c) => c.key === selected) ?? null;

  return (
    <section className="glass-panel p-6 sm:p-7" aria-label="Pattern map">
      <div className="relative">
        <h2 className="font-display text-2xl font-medium tracking-tight">Pattern map</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          How each measurement fed into the pattern Aurollis detected. Select one to see its
          contribution.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="relative">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pattern.changes.map((c) => {
                const isActive = c.key === selected;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setSelected(c.key)}
                    aria-pressed={isActive}
                    style={isActive ? { background: "var(--accent)" } : undefined}
                    className={`glass-tile px-3.5 py-3.5 text-left transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${TONE_TEXT(c.level)}`}
                  >
                    <p className="truncate font-display text-sm font-medium text-foreground">
                      {METRICS[c.key].label}
                    </p>
                    <p className="mt-1 text-xs font-semibold tabular-nums">
                      {c.baselineDetail.deviationPct >= 0 ? "+" : ""}
                      {c.baselineDetail.deviationPct.toFixed(0)}%
                    </p>
                    <TickMeter
                      className="mt-2.5"
                      value={c.contribution}
                      ticks={18}
                      tone={TONE_TICK[c.level] ?? "default"}
                      label={`${METRICS[c.key].label} contributes ${Math.round(c.contribution * 100)}% of the signal`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col items-center gap-4">
              <div className="hairline-ticks w-full max-w-md" aria-hidden />
              <span className="glass-chip px-5 py-2 font-display text-sm font-medium">
                Combined pattern · strength {pattern.strength}/100
              </span>
            </div>
          </div>

          <aside className="glass-tile p-4">
            {active ? (
              <>
                <h3 className="font-display font-medium">{METRICS[active.key].label}</h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Your baseline</dt>
                    <dd className="font-semibold tabular-nums">
                      {active.baselineDetail.baseline.toFixed(METRICS[active.key].decimals)}{" "}
                      {METRICS[active.key].unit}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Recent</dt>
                    <dd className="font-semibold tabular-nums">
                      {active.baselineDetail.recent.toFixed(METRICS[active.key].decimals)}{" "}
                      {METRICS[active.key].unit}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Typical range</dt>
                    <dd className="font-semibold tabular-nums">
                      {active.baselineDetail.low.toFixed(METRICS[active.key].decimals)}–
                      {active.baselineDetail.high.toFixed(METRICS[active.key].decimals)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Share of signal</dt>
                    <dd className="font-semibold tabular-nums">
                      {Math.round(active.contribution * 100)}%
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {active.level === "normal"
                    ? "This measurement stayed inside your personal range, so it did not push the pattern."
                    : `This measurement moved ${active.direction === "up" ? "above" : "below"} your usual range and accounts for about ${Math.round(active.contribution * 100)}% of the detected change.`}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No measurements available yet.</p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
