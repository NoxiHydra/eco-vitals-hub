import { createFileRoute } from "@tanstack/react-router";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useState } from "react";

import { ActionPlanPanel } from "@/components/eco/ActionPlanPanel";
import { AppShell } from "@/components/eco/AppShell";
import { MetricDeviationCard } from "@/components/eco/MetricDeviationCard";
import { MetricTrendChart } from "@/components/eco/MetricTrendChart";
import { TrustPanel } from "@/components/eco/TrustPanel";
import { WhyPanel } from "@/components/eco/WhyPanel";
import { statusStyles } from "@/components/eco/status";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildInsights, type InsightObservation } from "@/lib/eco/patterns";
import { useEco } from "@/lib/eco/provider";
import { METRICS, METRIC_KEYS, type MetricKey } from "@/lib/eco/types";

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
  significant: "border-status-important/30 bg-status-important-soft/40",
  mild: "border-status-change/30 bg-status-change-soft/40",
  normal: "border-border bg-card/50",
  stable: "border-border bg-card/50",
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
        <section className="glass-panel p-6">
          <div className="grid gap-6 md:grid-cols-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Detected pattern
              </p>
              <p className={`mt-2 font-display text-lg font-bold ${s.text}`}>{s.label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{pattern.summary}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Pattern duration
              </p>
              <p className="mt-2 font-display text-2xl font-bold">
                {pattern.durationDays} day{pattern.durationDays === 1 ? "" : "s"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {pattern.persistent ? "Persistent change" : "Not persistent"}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Signal strength
              </p>
              <p className="mt-2 font-display text-2xl font-bold">{pattern.strength}/100</p>
              <div className="mt-2 h-2 rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary transition-all"
                  style={{ width: `${Math.max(3, pattern.strength)}%` }}
                />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {pattern.strengthLabel} signal — this is not medical certainty.
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Data used
              </p>
              <p className="mt-2 font-display text-2xl font-bold">{records.length}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                logged days · baseline {baseline.baselineDates.length} · recent{" "}
                {baseline.recentDates.length}
              </p>
            </div>
          </div>
          <div className="mt-6">
            <Button onClick={() => setWhyOpen(true)}>Why? Show the breakdown</Button>
          </div>
        </section>

        <section aria-label="Observations">
          <h2 className="mb-4 text-xl font-bold">What Aurollis noticed</h2>
          {observations.length === 0 ? (
            <p className="glass-panel p-6 text-muted-foreground">
              Not enough history yet. Log data on the Vitals page or start Demo Mode.
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {observations.map((obs) => {
                const Icon = OBSERVATION_ICON[obs.level];
                return (
                  <li
                    key={obs.key}
                    className={`rounded-xl border p-4 transition-shadow hover:shadow-soft ${OBSERVATION_STYLE[obs.level]}`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`size-4 ${obs.level === "significant" ? "text-status-important" : obs.level === "mild" ? "text-status-change" : "text-muted-foreground"}`}
                        aria-hidden
                      />
                      <h3 className="font-display text-sm font-bold">{obs.label}</h3>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{obs.text}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Baseline and deviations">
          <h2 className="mb-4 text-xl font-bold">Baseline vs recent deviations</h2>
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
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Trend against your range</h2>
            <Tabs value={metric} onValueChange={(v) => setMetric(v as MetricKey)}>
              <TabsList className="h-auto w-full flex-wrap justify-start sm:h-9 sm:w-auto">
                {METRIC_KEYS.map((k) => (
                  <TabsTrigger key={k} value={k}>
                    {METRICS[k].label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <MetricTrendChart records={records} baseline={baseline} metric={metric} />
        </section>

        <section aria-label="Suggested next step">
          <h2 className="mb-4 text-xl font-bold">Suggested next steps</h2>
          <ActionPlanPanel pattern={pattern} />
        </section>

        <TrustPanel baseline={baseline} compact />
      </div>

      <WhyPanel open={whyOpen} onOpenChange={setWhyOpen} pattern={pattern} />
    </AppShell>
  );
}
