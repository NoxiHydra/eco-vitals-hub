import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import { levelChip } from "./status";
import type { MetricChange } from "@/lib/eco/patterns";
import { METRICS } from "@/lib/eco/types";

export function MetricDeviationCard({ change }: { change: MetricChange }) {
  const meta = METRICS[change.key];
  const m = change.baselineDetail;
  const Icon =
    change.direction === "up"
      ? ArrowUpRight
      : change.direction === "down"
        ? ArrowDownRight
        : ArrowRight;
  const fmt = (v: number) =>
    meta.decimals === 0 ? Math.round(v).toLocaleString() : v.toFixed(meta.decimals);

  // Position of recent value inside baseline ± 2 spread, for the range bar.
  const span = m.spread * 2;
  const pct = Math.min(
    100,
    Math.max(0, ((m.recent - (m.baseline - span)) / (span * 2)) * 100),
  );

  return (
    <article className="surface-card p-5 transition-shadow hover:shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-base font-bold">{meta.label}</h3>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${levelChip[change.level]}`}
        >
          {change.level === "normal" ? "In range" : change.level}
        </span>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <span className="font-display text-3xl font-bold">{fmt(m.recent)}</span>
        <span className="pb-1 text-sm text-muted-foreground">{meta.unit}</span>
        <span
          className={`ml-auto flex items-center gap-1 pb-1 text-sm font-bold ${
            change.level === "normal" ? "text-muted-foreground" : levelChip[change.level]?.split(" ")[1]
          }`}
        >
          <Icon className="size-4" aria-hidden />
          {m.deviationPct >= 0 ? "+" : ""}
          {m.deviationPct.toFixed(1)}%
        </span>
      </div>

      <p className="mt-1 text-sm text-muted-foreground">
        Your baseline: {fmt(m.baseline)} {meta.unit}
      </p>

      <div className="mt-4">
        <div className="relative h-2 rounded-full bg-muted">
          <div
            className="absolute inset-y-0 rounded-full bg-primary/25"
            style={{ left: "25%", width: "50%" }}
            aria-hidden
          />
          <div
            className="absolute -top-1 size-4 -translate-x-1/2 rounded-full border-2 border-background bg-primary"
            style={{ left: `${pct}%` }}
            aria-hidden
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Typical personal range {fmt(m.low)}–{fmt(m.high)} {meta.unit}
        </p>
      </div>
    </article>
  );
}