import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import { DottedNumber } from "./DottedNumber";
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

  const span = m.spread * 2;
  const pct = Math.min(100, Math.max(0, ((m.recent - (m.baseline - span)) / (span * 2)) * 100));

  const isNormal = change.level === "normal";

  return (
    <article className="glass-panel group p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-base font-bold">{meta.label}</h3>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${levelChip[change.level]}`}
        >
          {isNormal ? "In range" : change.level}
        </span>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <DottedNumber
          value={fmt(m.recent)}
          size={28}
          label={`Recent ${meta.label} ${fmt(m.recent)} ${meta.unit}`}
        />
        <span className="pb-0.5 text-sm text-muted-foreground">{meta.unit}</span>
        <span
          className={`ml-auto flex items-center gap-1 pb-1 text-sm font-bold tabular-nums ${
            isNormal
              ? "text-muted-foreground"
              : change.direction === "down"
                ? "text-status-change"
                : "text-status-important"
          }`}
        >
          <Icon className="size-4" aria-hidden />
          {m.deviationPct >= 0 ? "+" : ""}
          {m.deviationPct.toFixed(1)}%
        </span>
      </div>

      <p className="mt-1 text-sm text-muted-foreground">
        Baseline {fmt(m.baseline)} {meta.unit}
      </p>

      <div className="mt-4">
        <div className="relative h-2 rounded-full bg-muted">
          <div
            className="absolute inset-y-0 rounded-full bg-primary/20"
            style={{ left: "25%", width: "50%" }}
            aria-hidden
          />
          <div
            className="absolute -top-1 size-4 -translate-x-1/2 rounded-full border-2 border-background shadow-soft transition-all group-hover:scale-110"
            style={{
              left: `${pct}%`,
              backgroundColor: isNormal
                ? "var(--color-status-normal)"
                : "var(--color-status-change)",
            }}
            aria-hidden
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Your typical range {fmt(m.low)}–{fmt(m.high)} {meta.unit}
        </p>
      </div>
    </article>
  );
}
