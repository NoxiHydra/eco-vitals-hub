import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { ActionPlanPanel } from "@/components/eco/ActionPlanPanel";
import { AppShell } from "@/components/eco/AppShell";
import { DashboardOverview } from "@/components/eco/DashboardOverview";
import { DottedNumber } from "@/components/eco/DottedNumber";
import { MetricDeviationCard } from "@/components/eco/MetricDeviationCard";
import { PatternMap } from "@/components/eco/PatternMap";
import { PatternStability } from "@/components/eco/PatternStability";
import { StatusHero } from "@/components/eco/StatusHero";
import { TrustPanel } from "@/components/eco/TrustPanel";
import { WhatChangedPanel } from "@/components/eco/WhatChangedPanel";
import { WhyPanel } from "@/components/eco/WhyPanel";
import { HealthInsightsCard } from "@/components/eco/health/HealthInsightsCard";
import { levelChip } from "@/components/eco/status";
import { Button } from "@/components/ui/button";
import { useEco } from "@/lib/eco/provider";

const TITLE = "Aurollis — Your personal health baseline & early-warning system";
const DESCRIPTION =
  "Aurollis learns your personal health baseline, detects meaningful changes, explains what changed and suggests safe next steps.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: Index,
});

const LOOP = [
  { step: "Baseline", detail: "Learn what is normal for you" },
  { step: "Change detection", detail: "Compare recent days with that baseline" },
  { step: "Explanation", detail: "Show what changed and what we can't know" },
  { step: "Action", detail: "Safe, non-diagnostic next steps" },
  { step: "Recheck", detail: "Watch the pattern return or persist" },
];

function Index() {
  const { pattern, baseline, timeline, hydrated, records } = useEco();
  const [whyOpen, setWhyOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const trackedDays = records.filter((record) =>
    [record.sleepHours, record.steps, record.waterMl, record.restingHr].some(
      (value) => typeof value === "number",
    ),
  ).length;

  return (
    <AppShell
      title="Your health at a glance"
      subtitle="Your latest measurements and how they compare with your personal baseline."
      meta={
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Tracked</p>
          <p className="mt-1.5 flex items-baseline justify-end gap-1.5">
            <DottedNumber
              value={String(trackedDays)}
              size={22}
              label={`${trackedDays} days tracked`}
            />
            <span className="text-xs text-muted-foreground">days</span>
          </p>
        </div>
      }
    >
      {!hydrated ? (
        <div
          className="glass-panel flex h-56 items-center justify-center text-sm text-muted-foreground"
          role="status"
        >
          Loading your dashboard…
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          <DashboardOverview />

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <StatusHero
              pattern={pattern}
              baseline={baseline}
              onWhy={() => setWhyOpen(true)}
              onActions={() => setActionsOpen(true)}
            />
            <div className="glass-panel grid place-items-center p-6">
              <PatternStability pattern={pattern} />
            </div>
          </div>

          {pattern.changes.length > 0 && (
            <>
              <WhatChangedPanel changes={pattern.changes} />
              <PatternMap pattern={pattern} />
            </>
          )}

          <section aria-label="Recent versus baseline">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-medium tracking-tight">
                  Recent vs your baseline
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Last {baseline.recentWindowDays} logged days against the{" "}
                  {baseline.baselineWindowDays} days before them.
                </p>
              </div>
              <Link to="/vitals" className="text-link">
                Log or view vitals <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
            {pattern.changes.length === 0 ? (
              <p className="glass-panel p-6 text-muted-foreground">
                No measurements yet. Add data on the Vitals page, or start Demo Mode above.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {pattern.changes.map((change) => (
                  <MetricDeviationCard key={change.key} change={change} />
                ))}
              </div>
            )}
          </section>

          <section aria-label="Health Intelligence">
            <HealthInsightsCard />
          </section>

          {(actionsOpen || pattern.status === "important") && (
            <section aria-label="Next steps">
              <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">
                What you can do next
              </h2>
              <ActionPlanPanel pattern={pattern} />
            </section>
          )}

          {timeline.length > 0 && (
            <section aria-label="Recent days">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h2 className="font-display text-2xl font-medium tracking-tight">Last few days</h2>
                <Link to="/timeline" className="text-link">
                  Full timeline <ArrowRight size={15} aria-hidden />
                </Link>
              </div>
              <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {timeline.slice(-5).map((point) => (
                  <li key={point.date} className="hub-card eco-fade-up p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {new Date(`${point.date}T12:00:00Z`).toLocaleDateString(undefined, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    <p
                      className={`mt-2 inline-block rounded-full px-2 py-1 text-xs font-bold ${levelChip[point.level]}`}
                    >
                      {point.label}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-label="How Aurollis works" className="glass-panel p-6 sm:p-7">
            <h2 className="font-display text-2xl font-medium tracking-tight">The Aurollis loop</h2>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {LOOP.map((item, i) => (
                <li key={item.step}>
                  <span className="grid size-8 place-items-center rounded-full bg-foreground/10 font-display text-sm font-semibold text-foreground">
                    {i + 1}
                  </span>
                  <p className="mt-2.5 font-medium">{item.step}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{item.detail}</p>
                </li>
              ))}
            </ol>
          </section>
          <TrustPanel baseline={baseline} />
        </div>
      )}
      <WhyPanel open={whyOpen} onOpenChange={setWhyOpen} pattern={pattern} />
    </AppShell>
  );
}
