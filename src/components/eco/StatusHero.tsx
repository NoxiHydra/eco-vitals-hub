import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { statusStyles } from "./status";
import { Button } from "@/components/ui/button";
import type { BaselineResult } from "@/lib/eco/baseline";
import type { PatternResult } from "@/lib/eco/patterns";

const STATUS_MESH: Record<PatternResult["status"], string> = {
  insufficient: "mesh-frost",
  normal: "mesh-frost mesh-calm",
  change: "mesh-ember",
  important: "mesh-rose",
};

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
  const colored = unusual;

  return (
    <section
      className={`mesh-card ${STATUS_MESH[pattern.status]} relative p-6 sm:p-9`}
      aria-label="Current pattern status"
    >
      <div className="relative">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${
              colored ? "bg-white/18 text-white" : s.chip
            }`}
          >
            <span className={`size-1.5 rounded-full ${colored ? "bg-white" : s.dot}`} aria-hidden />
            {s.label}
          </span>
          <span className="text-xs text-muted-foreground">
            Signal strength {pattern.strength}/100 · {pattern.strengthLabel}
          </span>
        </div>

        <h2 className="mt-5 max-w-3xl font-display text-2xl font-medium leading-snug tracking-tight sm:text-[2rem]">
          {pattern.headline}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          {pattern.summary}
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="glass-tile p-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Baseline window
            </dt>
            <dd className="mt-1.5 font-display text-xl font-medium tracking-tight">
              {baseline.baselineDates.length} days
            </dd>
          </div>
          <div className="glass-tile p-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Recent window
            </dt>
            <dd className="mt-1.5 font-display text-xl font-medium tracking-tight">
              {baseline.recentDates.length} days
            </dd>
          </div>
          <div className="glass-tile p-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Change duration
            </dt>
            <dd className="mt-1.5 font-display text-xl font-medium tracking-tight">
              {pattern.durationDays} day{pattern.durationDays === 1 ? "" : "s"}
            </dd>
          </div>
        </dl>

        <div className="mt-7 flex flex-wrap items-center gap-2.5">
          {unusual ? (
            <>
              <Button size="lg" onClick={onWhy}>
                Why?
              </Button>
              <Button size="lg" variant="secondary" onClick={onActions}>
                What should I do?
              </Button>
            </>
          ) : (
            <Button size="lg" variant="secondary" onClick={onWhy}>
              See what Aurollis compared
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
          Aurollis detects changes from your own baseline. It does not detect or diagnose illness.
        </p>
      </div>
    </section>
  );
}
