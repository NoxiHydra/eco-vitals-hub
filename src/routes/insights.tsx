import { createFileRoute } from "@tanstack/react-router";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useState } from "react";

import { ActionPlanPanel } from "@/components/eco/ActionPlanPanel";
import { AppShell } from "@/components/eco/AppShell";
import { DottedNumber } from "@/components/eco/DottedNumber";
import { MetricDeviationCard } from "@/components/eco/MetricDeviationCard";
import { MetricTabs } from "@/components/eco/MetricTabs";
import { MetricTrendChart } from "@/components/eco/MetricTrendChart";
import { TickMeter, type TickTone } from "@/components/eco/TickMeter";
import { TrustPanel } from "@/components/eco/TrustPanel";
import { WhyPanel } from "@/components/eco/WhyPanel";
import { statusStyles } from "@/components/eco/status";
import { Button } from "@/components/ui/button";
import { buildInsights, type InsightObservation } from "@/lib/eco/patterns";
import { useEco } from "@/lib/eco/provider";
import type { MetricKey } from "@/lib/eco/types";

const TITLE = "Insights — Aurollis pattern analysis";
const DESCRIPTION =
  "See your current personal baseline, recent deviations, detected patterns, pattern duration and signal strength in Aurollis.";

export const Route = createFileRoute("/insights")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: InsightsPage,
});

const OBSERVATION_ICON: Record<InsightObservation["level"], typeof Minus> = {
  significant: TrendingDown,
  mild: TrendingUp,
  normal: Minus,
  stable: Minus,
};

const OBSERVATION_STYLE: Record<InsightObservation["level"], string> = {
  significant: "mesh-status-important",
  mild: "mesh-status-change",
  normal: "",
  stable: "",
};

const SIGNAL_TONE: Record<string, TickTone> = {
  important: "important",
  change: "change",
  normal: "normal",
};

function InsightsPage() {
  const { pattern, baseline, records } = useEco();
  const [metric, setMetric] = useState<MetricKey>("sleepHours");
  const [whyOpen, setWhyOpen] = useState(false);
  const s = statusStyles[pattern.status];
  const observations = buildInsights(records, baseline, pattern);

  return (
    <AppShell
      title="Insights"
      subtitle="What your personal baseline is, what moved away from it, how long that has lasted and how strong the combined signal is."
    >
      <div className="space-y-10">
        <section className="mesh-card mesh-frost p-6 sm:p-7" aria-label="Pattern summary">
          <div className="grid gap-6 md:grid-cols-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Detected pattern
              </p>
              <p className={`mt-2 font-display text-lg font-medium tracking-tight ${s.text}`}>
                {s.label}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {pattern.summary}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Pattern duration
              </p>
              <p className="mt-2 flex items-end gap-1.5">
                <DottedNumber
                  value={String(pattern.durationDays)}
                  size={28}
                  label={`Pattern duration ${pattern.durationDays} day${pattern.durationDays === 1 ? "" : "s"}`}
                />
                <span className="mb-0.5 text-xs text-muted-foreground">
                  day{pattern.durationDays === 1 ? "" : "s"}
                </span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {pattern.persistent ? "Persistent change" : "Not persistent"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Signal strength
              </p>
              <p className="mt-2 flex items-end gap-1.5">
                <DottedNumber
                  value={String(pattern.strength)}
                  size={28}
                  label={`Signal strength ${pattern.strength} out of 100`}
                />
                <span className="mb-0.5 text-xs text-muted-foreground">/ 100</span>
              </p>
              <TickMeter
                className="mt-2.5"
                value={pattern.strength / 100}
                ticks={32}
                tone={SIGNAL_TONE[pattern.status] ?? "default"}
                label={`Signal strength ${pattern.strength} out of 100`}
              />
              <p className="mt-2 text-sm text-muted-foreground">
                {pattern.strengthLabel} signal — this is not medical certainty.
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Data used
              </p>
              <p className="mt-2 flex items-end gap-1.5">
                <DottedNumber
                  value={String(records.length)}
                  size={28}
                  label={`${records.length} logged days`}
                />
                <span className="mb-0.5 text-xs text-muted-foreground">logged days</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                baseline {baseline.baselineDates.length} · recent {baseline.recentDates.length}
              </p>
            </div>
          </div>
          <div className="mt-6">
            <Button onClick={() => setWhyOpen(true)}>Why? Show the breakdown</Button>
          </div>
        </section>

        <section aria-label="Observations">
          <h2 className="mb-4 font-display text-xl font-medium tracking-tight">
            What Aurollis noticed
          </h2>
          {observations.length === 0 ? (
            <p className="glass-panel p-6 text-muted-foreground">
              Not enough history yet. Log data on the Vitals page or start Demo Mode.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {observations.map((obs) => {
                const Icon = OBSERVATION_ICON[obs.level];
                return (
                  <li
                    key={obs.key}
                    className={`mesh-card mesh-frost p-5 ${OBSERVATION_STYLE[obs.level]}`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`size-4 ${obs.level === "significant" ? "text-status-important" : obs.level === "mild" ? "text-status-change" : "text-muted-foreground"}`}
                        aria-hidden
                      />
                      <h3 className="font-display text-sm font-medium">{obs.label}</h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{obs.text}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Baseline and deviations">
          <h2 className="mb-4 font-display text-xl font-medium tracking-tight">
            Baseline vs recent deviations
          </h2>
          {pattern.changes.length === 0 ? (
            <p className="glass-panel p-6 text-muted-foreground">
              Not enough history yet. Log data on the Vitals page or start Demo Mode.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {pattern.changes.map((c) => (
                <MetricDeviationCard key={c.key} change={c} />
              ))}
            </div>
          )}
        </section>

        <section aria-label="Trend" className="glass-panel p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-medium tracking-tight">
              Trend against your range
            </h2>
            <MetricTabs value={metric} onValueChange={setMetric} />
          </div>
          <MetricTrendChart records={records} baseline={baseline} metric={metric} />
        </section>

        <section aria-label="Suggested next step">
          <h2 className="mb-4 font-display text-xl font-medium tracking-tight">
            Suggested next steps
          </h2>
          <ActionPlanPanel pattern={pattern} />
        </section>

        <TrustPanel baseline={baseline} compact />
      </div>

      <WhyPanel open={whyOpen} onOpenChange={setWhyOpen} pattern={pattern} />
    </AppShell>
  );
}
