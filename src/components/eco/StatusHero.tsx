import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { statusStyles } from "./status";
import { Button } from "@/components/ui/button";
import type { BaselineResult } from "@/lib/eco/baseline";
import type { PatternResult } from "@/lib/eco/patterns";

export function StatusHero({
  pattern,
  baseline,
  onWhy,
  onActions,
}: {
  pattern: PatternResult;
  baseline: BaselineResult;
  onWhy: () => void;
  onActions: () => void;
}) {
  const s = statusStyles[pattern.status];
  const unusual = pattern.status === "change" || pattern.status === "important";

  return (
    <section
      className={`surface-card relative overflow-hidden p-6 sm:p-9 ${s.border}`}
      aria-label="Current pattern status"
    >
      <div className={`absolute inset-x-0 top-0 h-1.5 ${s.dot}`} aria-hidden />
      <div
        className={`absolute -right-12 -top-12 size-44 rounded-full ${s.bg} opacity-60 blur-3xl`}
        aria-hidden
      />

      <div className="relative">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${s.chip}`}
          >
            <span className={`size-2 rounded-full ${s.dot}`} aria-hidden />
            {s.label}
          </span>
          <span className="text-xs font-semibold text-muted-foreground">
            Signal strength {pattern.strength}/100 · {pattern.strengthLabel}
          </span>
        </div>

        <h2 className="mt-5 max-w-3xl text-2xl font-bold leading-snug sm:text-[2rem]">
          {pattern.headline}
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{pattern.summary}</p>

        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border/60 bg-card/50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Baseline window
            </dt>
            <dd className="mt-1 font-display text-lg font-bold">
              {baseline.baselineDates.length} days
            </dd>
          </div>
          <div className="rounded-xl border border-border/60 bg-card/50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Recent window
            </dt>
            <dd className="mt-1 font-display text-lg font-bold">
              {baseline.recentDates.length} days
            </dd>
          </div>
          <div className="rounded-xl border border-border/60 bg-card/50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Change duration
            </dt>
            <dd className="mt-1 font-display text-lg font-bold">
              {pattern.durationDays} day{pattern.durationDays === 1 ? "" : "s"}
            </dd>
          </div>
        </dl>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          {unusual ? (
            <>
              <Button size="lg" onClick={onWhy}>
                Why?
              </Button>
              <Button size="lg" variant="outline" onClick={onActions}>
                What should I do?
              </Button>
            </>
          ) : (
            <Button size="lg" variant="outline" onClick={onWhy}>
              See what EcoVitals compared
            </Button>
          )}
          <Button size="lg" variant="ghost" asChild>
            <Link to="/insights">
              Full insights <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </div>

        <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          EcoVitals detects changes from your own baseline. It does not detect or
          diagnose illness.
        </p>
      </div>
    </section>
  );
}
