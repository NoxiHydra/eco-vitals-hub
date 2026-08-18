import { Eye, HelpCircle } from "lucide-react";

import type { BaselineResult } from "@/lib/eco/baseline";
import { METRICS, METRIC_KEYS } from "@/lib/eco/types";

/** "Why we're saying this" — the transparency layer behind every insight. */
export function TrustPanel({
  baseline,
  compact = false,
}: {
  baseline: BaselineResult;
  compact?: boolean;
}) {
  const rows = METRIC_KEYS.map((key) => ({
    key,
    label: METRICS[key].label,
    detail: baseline.metrics[key],
  }));

  return (
    <section
      className={`glass-panel ${compact ? "p-5" : "p-6 sm:p-7"}`}
      aria-label="Why we are saying this"
    >
      <div className="relative grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <Eye className="size-4" aria-hidden /> Why we&apos;re saying this
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            {rows.map((row) => (
              <li key={row.key} className="glass-tile flex items-center justify-between px-3 py-2">
                <span className="font-semibold">{row.label}</span>
                <span className="text-muted-foreground">
                  {row.detail
                    ? `${row.detail.daysOfRecentData} recent · ${row.detail.daysOfBaselineData} baseline days`
                    : "not enough data yet"}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <HelpCircle className="size-4" aria-hidden /> What we don&apos;t know
          </h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>These measurements cannot determine the cause of a change.</li>
            <li>
              Symptoms, stress, medication, travel, heat and illness are not
              measured unless you record them.
            </li>
            <li>
              Missing days reduce how confident the comparison can be.
            </li>
            <li>This does not indicate a diagnosis.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
