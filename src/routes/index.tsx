import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { ActionPlanPanel } from "@/components/eco/ActionPlanPanel";
import { AppShell } from "@/components/eco/AppShell";
import { DashboardOverview } from "@/components/eco/DashboardOverview";
import { MetricDeviationCard } from "@/components/eco/MetricDeviationCard";
import { PatternMap } from "@/components/eco/PatternMap";
import { PatternStability } from "@/components/eco/PatternStability";
import { StatusHero } from "@/components/eco/StatusHero";
import { TrustPanel } from "@/components/eco/TrustPanel";
import { WhatChangedPanel } from "@/components/eco/WhatChangedPanel";
import { WhyPanel } from "@/components/eco/WhyPanel";
import { levelChip } from "@/components/eco/status";
import { Button } from "@/components/ui/button";
import { useEco } from "@/lib/eco/provider";

const TITLE = "EcoVitals 2.0 — Your personal health baseline & early-warning system";
const DESCRIPTION =
  "EcoVitals 2.0 learns your personal health baseline, detects meaningful changes, explains what changed and suggests safe next steps.";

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
  const { pattern, baseline, timeline, hydrated } = useEco();
  const [whyOpen, setWhyOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);

  return (
    <AppShell title="Your health at a glance" subtitle="Here is your personal health overview.">
      {!hydrated ? (
        <div className="glass-panel h-56 animate-pulse" aria-hidden />
      ) : (
        <div className="space-y-10">
          <DashboardOverview />
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Your personal baseline
            </p>
            <h2 className="text-2xl font-semibold">A closer look at your patterns</h2>
            <p className="text-sm text-muted-foreground">
              Understand what changed and how it compares with your history.
            </p>
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-stretch">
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

          {pattern.changes.length > 0 ? (
            <>
              <WhatChangedPanel changes={pattern.changes} />
              <PatternMap pattern={pattern} />
            </>
          ) : null}

          <section aria-label="Recent versus baseline">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Recent vs your baseline</h2>
                <p className="text-sm text-muted-foreground">
                  Last {baseline.recentWindowDays} logged days against the{" "}
                  {baseline.baselineWindowDays} days before them.
                </p>
              </div>
              <Button variant="ghost" asChild>
                <Link to="/vitals">Log or view vitals</Link>
              </Button>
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

          {actionsOpen || pattern.status === "important" ? (
            <section aria-label="Next steps">
              <h2 className="mb-4 text-xl font-bold">What you can do next</h2>
              <ActionPlanPanel pattern={pattern} />
            </section>
          ) : null}

          {timeline.length > 0 ? (
            <section aria-label="Recent days">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-xl font-bold">Last few days</h2>
                <Button variant="ghost" asChild>
                  <Link to="/timeline">Full timeline</Link>
                </Button>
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
          ) : null}

          <section aria-label="How EcoVitals works" className="glass-panel p-6">
            <h2 className="text-xl font-bold">The EcoVitals 2.0 loop</h2>
            <ol className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {LOOP.map((item, i) => (
                <li key={item.step} className="group">
                  <span className="brand-gradient-bg grid size-8 place-items-center rounded-lg font-display text-sm font-bold text-primary-foreground shadow-soft transition-transform group-hover:scale-110">
                    {i + 1}
                  </span>
                  <p className="mt-2 font-display font-bold">{item.step}</p>
                  <p className="text-sm text-muted-foreground">{item.detail}</p>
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
