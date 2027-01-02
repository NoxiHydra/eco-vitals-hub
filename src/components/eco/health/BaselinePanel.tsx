import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { levelChip } from "@/components/eco/status";
import type { BaselineInsight, BaselineOverview } from "@/lib/eco/health/analytics";
import { METRICS, formatMetricValue } from "@/lib/eco/types";
import { cn } from "@/lib/utils";

const LEVEL_BAR: Record<BaselineInsight["level"], string> = {
  normal: "bg-status-normal",
  mild: "bg-status-change",
  significant: "bg-status-important",
};

function RangeBar({ insight }: { insight: BaselineInsight }) {
  const scale = insight.high - insight.low;
  const pad = Math.max(scale * 0.75, 0.0001);
  const min = Math.min(insight.low, insight.recent, insight.baseline) - pad;
  const max = Math.max(insight.high, insight.recent, insight.baseline) + pad;
  const span = max - min || 1;
  const pct = (value: number) => ((value - min) / span) * 100;
  const bandLeft = pct(insight.low);
  const bandWidth = pct(insight.high) - bandLeft;
  const tone = insight.adverseZ <= -1 ? "bg-status-normal" : LEVEL_BAR[insight.level];
  const dotLeft = Math.min(97, Math.max(3, pct(insight.recent)));

  return (
    <div
      className="relative mt-4 h-6"
      role="img"
      aria-label={`Typical range ${formatMetricValue(insight.key, insight.low)} to ${formatMetricValue(insight.key, insight.high)} ${insight.unit}. Personal baseline ${formatMetricValue(insight.key, insight.baseline)} ${insight.unit}. Recent average ${formatMetricValue(insight.key, insight.recent)} ${insight.unit}.`}
    >
      <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-muted" />
      <div
        className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-status-normal/30"
        style={{ left: `${bandLeft}%`, width: `${Math.max(bandWidth, 3)}%` }}
      />
      <div
        className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/70"
        style={{ left: `${pct(insight.baseline)}%` }}
      />
      <div
        className={cn(
          "absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background",
          tone,
        )}
        style={{ left: `${dotLeft}%` }}
      />
    </div>
  );
}

function MetricInsightCard({ insight }: { insight: BaselineInsight }) {
  const meta = METRICS[insight.key];
  const chip =
    insight.adverseZ <= -1
      ? levelChip["normal"]
      : (levelChip[insight.level] ?? levelChip["normal"]);
  return (
    <article className="glass-tile flex flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {insight.label}
          </p>
          <p className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-medium leading-none tabular-nums">
              {formatMetricValue(insight.key, insight.recent)}
            </span>
            <span className="text-sm text-muted-foreground">{insight.unit}</span>
            <span className="text-xs text-muted-foreground">recent avg</span>
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-tight",
            chip,
          )}
        >
          {insight.statusText}
        </span>
      </div>

      <RangeBar insight={insight} />

      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          Usual {formatMetricValue(insight.key, insight.low)}–
          {formatMetricValue(insight.key, insight.high)} {insight.unit}
        </span>
        <span>
          {insight.daysOfBaselineData} baseline days · {insight.daysOfRecentData} recent
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{insight.explanation}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        {insight.trendDetail}{" "}
        {meta.adverseDirection === "down"
          ? "Higher is usually better for this signal."
          : "Lower is usually better for this signal."}
      </p>
    </article>
  );
}

export function BaselinePanel({ overview }: { overview: BaselineOverview }) {
  const readiness = Math.min(100, Math.round((overview.daysTracked / overview.requiredDays) * 100));

  return (
    <section aria-labelledby="baseline-heading" className="flex flex-col gap-4">
      <header className="glass-panel relative p-5 sm:p-6">
        <div className="relative flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
          <div className="min-w-0 max-w-2xl">
            <h2 id="baseline-heading" className="font-display text-2xl font-medium tracking-tight">
              Your personal baseline
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Aurollis compares your last {overview.recentWindowDays} logged days with the{" "}
              {overview.baselineWindowDays} days before them. There are no population averages here
              — only your own usual range.
            </p>
          </div>
          <div className="w-full min-w-44 sm:w-56">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Baseline readiness
            </p>
            <p className="mt-1 font-display text-lg font-medium">
              {overview.insufficient
                ? `${overview.daysTracked} of ${overview.requiredDays} days`
                : "Baseline ready"}
            </p>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={readiness}
              aria-label="Days of history collected"
            >
              <div
                className="h-full rounded-full bg-status-normal transition-[width] duration-500"
                style={{ width: `${readiness}%` }}
              />
            </div>
          </div>
        </div>
        {overview.insufficient ? (
          <p className="relative mt-4 rounded-2xl bg-muted/60 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            Your baseline is still forming. Keep logging daily readings — around{" "}
            {overview.requiredDays} days make it reliable. Until then, treat these comparisons as
            provisional.
          </p>
        ) : null}
      </header>

      {overview.metrics.length === 0 ? (
        <div className="glass-panel p-6 text-sm leading-relaxed text-muted-foreground">
          No baseline yet. Add a few days of sleep, activity, hydration and resting heart rate on
          the Vitals page and your personal range will appear here.
          <Link to="/vitals" className="text-link ml-2">
            Go to Vitals <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {overview.metrics.map((insight) => (
              <MetricInsightCard key={insight.key} insight={insight} />
            ))}
          </div>

          <div className="glass-tile flex flex-col gap-3 p-4">
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <span
                  className="inline-block h-2 w-8 rounded-full bg-status-normal/40"
                  aria-hidden
                />
                Your typical range
              </li>
              <li className="flex items-center gap-2">
                <span
                  className="inline-block h-4 w-0.5 rounded-full bg-muted-foreground/70"
                  aria-hidden
                />
                Personal baseline
              </li>
              <li className="flex items-center gap-2">
                <span className="inline-block size-3 rounded-full bg-foreground" aria-hidden />
                Recent average
              </li>
            </ul>
            <p className="text-xs leading-relaxed text-muted-foreground">
              The same scale is used for every metric: a recent average outside the shaded band is
              simply outside what is usual for you. This is not a medical threshold.
            </p>
          </div>

          {overview.missing.length > 0 ? (
            <p className="glass-tile p-4 text-sm text-muted-foreground">
              Still collecting enough history for:{" "}
              <span className="font-medium text-foreground">
                {overview.missing.map((key) => METRICS[key].label).join(", ")}
              </span>
              . Three or more baseline readings of a metric are needed before it is compared.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
