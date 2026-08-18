import { useState } from "react";

import type { PatternResult } from "@/lib/eco/patterns";
import { METRICS } from "@/lib/eco/types";

/**
 * Pattern Map — shows how each measurement fed the detected pattern.
 * Clicking a measurement explains its contribution.
 */
export function PatternMap({ pattern }: { pattern: PatternResult }) {
  const [selected, setSelected] = useState<string | null>(
    pattern.changes[0]?.key ?? null,
  );
  const active = pattern.changes.find((c) => c.key === selected) ?? null;

  const tone = (level: string) =>
    level === "significant"
      ? "border-status-important/45 text-status-important"
      : level === "mild"
        ? "border-status-change/45 text-status-change"
        : "border-border text-muted-foreground";

  return (
    <section className="glass-panel p-6 sm:p-7" aria-label="Pattern map">
      <div className="relative">
        <h2 className="font-display text-xl font-bold">Pattern map</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          How each measurement fed into the pattern EcoVitals detected. Select one
          to see its contribution.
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
                    className={`glass-tile border px-3 py-3 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tone(c.level)} ${isActive ? "ring-2 ring-primary/40" : ""}`}
                  >
                    <p className="truncate font-display text-sm font-bold text-foreground">
                      {METRICS[c.key].label}
                    </p>
                    <p className="mt-1 text-xs font-bold tabular-nums">
                      {c.baselineDetail.deviationPct >= 0 ? "+" : ""}
                      {c.baselineDetail.deviationPct.toFixed(0)}%
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-700"
                        style={{ width: `${Math.max(3, c.contribution * 100)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col items-center">
              <svg
                viewBox="0 0 320 70"
                className="h-16 w-full max-w-md text-primary/50"
                aria-hidden
              >
                <path
                  d="M40 4 C40 40 160 30 160 62 M160 4 C160 40 160 30 160 62 M280 4 C280 40 160 30 160 62"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeDasharray="5 5"
                />
              </svg>
              <span className="glass-chip px-5 py-2 font-display text-sm font-bold">
                Combined pattern · strength {pattern.strength}/100
              </span>
            </div>
          </div>

          <aside className="glass-tile p-4">
            {active ? (
              <>
                <h3 className="font-display font-bold">
                  {METRICS[active.key].label}
                </h3>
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
                <p className="mt-3 text-sm text-muted-foreground">
                  {active.level === "normal"
                    ? "This measurement stayed inside your personal range, so it did not push the pattern."
                    : `This measurement moved ${active.direction === "up" ? "above" : "below"} your usual range and accounts for about ${Math.round(active.contribution * 100)}% of the detected change.`}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No measurements available yet.
              </p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
