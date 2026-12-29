import { useState } from "react";

import { DottedNumber } from "@/components/eco/DottedNumber";
import { HairlineWaveform, type WavePoint } from "@/components/eco/HairlineWaveform";
import type { BaselineResult } from "@/lib/eco/baseline";
import { METRICS, formatMetricValue, type DailyRecord, type MetricKey } from "@/lib/eco/types";

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

/**
 * Metric history drawn as a hairline tick waveform, matching the dashboard's
 * hero reading instead of a boxed chart. The typical personal range stays in
 * the readout so the baseline comparison is not lost.
 */
export function MetricTrendChart({
  records,
  baseline,
  metric,
  days = 21,
}: {
  records: DailyRecord[];
  baseline: BaselineResult;
  metric: MetricKey;
  days?: number;
}) {
  const meta = METRICS[metric];
  const range = baseline.metrics[metric];
  const [active, setActive] = useState<WavePoint | null>(null);

  const points: WavePoint[] = records
    .slice(-days)
    .filter((record) => typeof record[metric] === "number")
    .map((record) => ({ label: shortDate(record.date), value: record[metric] as number }));

  const shown =
    active && points.some((point) => point.label === active.label)
      ? active
      : (points[points.length - 1] ?? null);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {meta.label} · last {days} days
          </p>
          <p className="mt-2 flex items-end gap-1.5">
            <DottedNumber
              value={shown ? formatMetricValue(metric, shown.value) : "—"}
              size={32}
              label={
                shown
                  ? `${meta.label} ${formatMetricValue(metric, shown.value)} ${meta.unit}`
                  : `No ${meta.label.toLowerCase()} readings`
              }
            />
            <span className="mb-0.5 text-xs text-muted-foreground">{meta.unit}</span>
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {shown ? shown.label : "No readings in this window"}
            {range
              ? ` · typical ${formatMetricValue(metric, range.low)}–${formatMetricValue(metric, range.high)} ${meta.unit}`
              : ""}
          </p>
        </div>
        {range ? (
          <span className="glass-chip px-3.5 py-1.5 text-[11px] text-muted-foreground">
            Personal range {formatMetricValue(metric, range.low)}–
            {formatMetricValue(metric, range.high)} {meta.unit}
          </span>
        ) : null}
      </div>

      <div className="mt-4">
        {points.length > 0 ? (
          <HairlineWaveform
            key={metric}
            points={points}
            height={172}
            unit={meta.unit}
            label={`Scrub ${meta.label.toLowerCase()} readings`}
            onActiveChange={setActive}
          />
        ) : (
          <>
            <HairlineWaveform points={[]} height={172} />
            <p className="mt-3 text-center text-sm text-muted-foreground">
              Your {meta.label.toLowerCase()} trend starts with your first logged reading.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
