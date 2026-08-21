import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { BaselineResult } from "@/lib/eco/baseline";
import { METRICS, type DailyRecord, type MetricKey } from "@/lib/eco/types";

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
  const m = baseline.metrics[metric];
  const data = records.slice(-days).map((r) => ({
    date: r.date.slice(5),
    value: r[metric] ?? null,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`fill-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            width={46}
            domain={["auto", "auto"]}
          />
          {m ? (
            <ReferenceArea
              y1={m.low}
              y2={m.high}
              fill="var(--color-status-normal)"
              fillOpacity={0.12}
            />
          ) : null}
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid var(--color-border)",
              fontSize: 12,
            }}
            formatter={(value: number | string) => [`${value} ${meta.unit}`, meta.label]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            fill={`url(#fill-${metric})`}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
      <p className="mt-2 text-xs text-muted-foreground">
        Shaded band = your typical personal range for {meta.label.toLowerCase()}.
      </p>
    </div>
  );
}
