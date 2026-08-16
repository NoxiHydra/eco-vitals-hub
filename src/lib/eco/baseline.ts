import {
  METRICS,
  METRIC_KEYS,
  type DailyRecord,
  type MetricKey,
} from "./types";

export interface MetricBaseline {
  key: MetricKey;
  /** Mean of the personal baseline window. */
  baseline: number;
  /** Spread (standard deviation, floored) of the baseline window. */
  spread: number;
  /** Typical personal range: baseline ± 1 spread. */
  low: number;
  high: number;
  /** Mean of the recent window. */
  recent: number;
  /** Percentage change of recent vs baseline. */
  deviationPct: number;
  /** Standardised deviation, signed so positive always means "adverse". */
  adverseZ: number;
  daysOfBaselineData: number;
  daysOfRecentData: number;
}

export interface BaselineResult {
  metrics: Record<MetricKey, MetricBaseline | null>;
  baselineWindowDays: number;
  recentWindowDays: number;
  baselineDates: string[];
  recentDates: string[];
  /** True when there is not enough history to trust the baseline. */
  insufficientData: boolean;
}

export const RECENT_WINDOW_DAYS = 7;
export const BASELINE_WINDOW_DAYS = 28;

function mean(values: number[]) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[]) {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(
    values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1),
  );
}

export function sortRecords(records: DailyRecord[]): DailyRecord[] {
  return [...records].sort((a, b) => a.date.localeCompare(b.date));
}

function values(records: DailyRecord[], key: MetricKey): number[] {
  return records
    .map((r) => r[key])
    .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
}

/**
 * Deterministic, transparent personal baseline:
 * the most recent `RECENT_WINDOW_DAYS` records form the "recent" window and the
 * `BASELINE_WINDOW_DAYS` records before them form the personal baseline. No
 * population thresholds are used anywhere in this calculation.
 */
export function computeBaseline(
  allRecords: DailyRecord[],
  options?: { recentDays?: number; baselineDays?: number },
): BaselineResult {
  const recentDays = options?.recentDays ?? RECENT_WINDOW_DAYS;
  const baselineDays = options?.baselineDays ?? BASELINE_WINDOW_DAYS;
  const sorted = sortRecords(allRecords);

  const recent = sorted.slice(-recentDays);
  const baseline = sorted.slice(
    Math.max(0, sorted.length - recentDays - baselineDays),
    Math.max(0, sorted.length - recentDays),
  );

  const metrics = {} as Record<MetricKey, MetricBaseline | null>;

  for (const key of METRIC_KEYS) {
    const baseVals = values(baseline, key);
    const recentVals = values(recent, key);
    if (baseVals.length < 3 || recentVals.length < 1) {
      metrics[key] = null;
      continue;
    }
    const b = mean(baseVals);
    const spread = Math.max(stdDev(baseVals), METRICS[key].minSpread);
    const r = mean(recentVals);
    const rawZ = (r - b) / spread;
    metrics[key] = {
      key,
      baseline: b,
      spread,
      low: b - spread,
      high: b + spread,
      recent: r,
      deviationPct: b === 0 ? 0 : ((r - b) / b) * 100,
      adverseZ: METRICS[key].adverseDirection === "down" ? -rawZ : rawZ,
      daysOfBaselineData: baseVals.length,
      daysOfRecentData: recentVals.length,
    };
  }

  return {
    metrics,
    baselineWindowDays: baselineDays,
    recentWindowDays: recentDays,
    baselineDates: baseline.map((r) => r.date),
    recentDates: recent.map((r) => r.date),
    insufficientData: baseline.length < 7 || recent.length < 2,
  };
}

/** Compare a single day against the baseline, used by the timeline. */
export function dayDeviation(
  record: DailyRecord,
  result: BaselineResult,
  key: MetricKey,
): { deviationPct: number; adverseZ: number } | null {
  const m = result.metrics[key];
  const value = record[key];
  if (!m || typeof value !== "number") return null;
  const rawZ = (value - m.baseline) / m.spread;
  return {
    deviationPct: m.baseline === 0 ? 0 : ((value - m.baseline) / m.baseline) * 100,
    adverseZ: METRICS[key].adverseDirection === "down" ? -rawZ : rawZ,
  };
}