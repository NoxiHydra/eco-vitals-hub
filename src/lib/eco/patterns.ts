import {
  dayDeviation,
  type BaselineResult,
  type MetricBaseline,
} from "./baseline";
import {
  METRICS,
  METRIC_KEYS,
  type DailyRecord,
  type MetricKey,
} from "./types";

export type ChangeLevel = "normal" | "mild" | "significant";
export type PatternStatus = "insufficient" | "normal" | "change" | "important";

export interface MetricChange {
  key: MetricKey;
  label: string;
  level: ChangeLevel;
  direction: "up" | "down" | "flat";
  /** How much this metric contributed to the overall pattern score (0-1). */
  contribution: number;
  baselineDetail: MetricBaseline;
}

export interface PatternResult {
  status: PatternStatus;
  /** Combined adverse pattern score across all metrics. */
  score: number;
  /** 0-100 pattern strength — NOT a medical confidence value. */
  strength: number;
  strengthLabel: "Weak" | "Moderate" | "Strong";
  /** Number of consecutive recent days that already looked unusual. */
  durationDays: number;
  persistent: boolean;
  changes: MetricChange[];
  /** Changes ordered by contribution, only those above "normal". */
  drivers: MetricChange[];
  headline: string;
  summary: string;
}

const MILD_Z = 1;
const SIGNIFICANT_Z = 2;

function levelFor(adverseZ: number): ChangeLevel {
  const z = adverseZ;
  if (z >= SIGNIFICANT_Z) return "significant";
  if (z >= MILD_Z) return "mild";
  return "normal";
}

/** Count how many of the most recent days already showed a combined change. */
function computeDuration(
  records: DailyRecord[],
  baseline: BaselineResult,
): number {
  const recent = records.slice(-baseline.recentWindowDays);
  let streak = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    const day = recent[i];
    if (!day) break;
    let dayScore = 0;
    for (const key of METRIC_KEYS) {
      const dev = dayDeviation(day, baseline, key);
      if (dev && dev.adverseZ > 0) dayScore += dev.adverseZ;
    }
    if (dayScore >= 2) streak++;
    else break;
  }
  return streak;
}

export function detectPattern(
  records: DailyRecord[],
  baseline: BaselineResult,
): PatternResult {
  const changes: MetricChange[] = [];
  let adverseSum = 0;

  for (const key of METRIC_KEYS) {
    const m = baseline.metrics[key];
    if (!m) continue;
    const level = levelFor(m.adverseZ);
    const direction =
      Math.abs(m.deviationPct) < 2 ? "flat" : m.recent > m.baseline ? "up" : "down";
    const adverse = Math.max(0, m.adverseZ);
    adverseSum += adverse;
    changes.push({
      key,
      label: METRICS[key].label,
      level,
      direction,
      contribution: adverse,
      baselineDetail: m,
    });
  }

  for (const c of changes) {
    c.contribution = adverseSum > 0 ? c.contribution / adverseSum : 0;
  }
  changes.sort((a, b) => b.contribution - a.contribution);

  const drivers = changes.filter((c) => c.level !== "normal");
  const durationDays = computeDuration(records, baseline);
  const significantCount = changes.filter((c) => c.level === "significant").length;
  const strength = Math.min(100, Math.round((adverseSum / 6) * 100));
  const strengthLabel: PatternResult["strengthLabel"] =
    strength >= 66 ? "Strong" : strength >= 33 ? "Moderate" : "Weak";
  const persistent = durationDays >= 3 && drivers.length >= 2;

  let status: PatternStatus;
  if (baseline.insufficientData) status = "insufficient";
  else if (persistent && (significantCount >= 1 || drivers.length >= 3))
    status = "important";
  else if (drivers.length >= 2 || significantCount >= 1) status = "change";
  else status = "normal";

  const headline =
    status === "insufficient"
      ? "Still learning your personal baseline"
      : status === "important"
        ? "Your recent measurements show a persistent change from your usual baseline."
        : status === "change"
          ? "Something has changed from your normal pattern."
          : "Your recent pattern looks consistent with your usual baseline.";

  const driverText = drivers.map((d) => d.label.toLowerCase()).join(", ");
  const summary =
    status === "insufficient"
      ? "Log a few more days — or turn on Demo Mode — so EcoVitals can learn what is normal for you."
      : status === "normal"
        ? `All tracked signals sit inside your own typical range over the last ${baseline.recentWindowDays} days.`
        : `${drivers.length} signal${drivers.length > 1 ? "s" : ""} moved outside your personal range (${driverText}) across the last ${Math.max(durationDays, 1)} day${durationDays > 1 ? "s" : ""}.`;

  return {
    status,
    score: adverseSum,
    strength,
    strengthLabel,
    durationDays,
    persistent,
    changes,
    drivers,
    headline,
    summary,
  };
}

export interface InsightObservation {
  key: MetricKey;
  label: string;
  text: string;
  level: ChangeLevel | "stable";
}

export function buildInsights(
  records: DailyRecord[],
  baseline: BaselineResult,
  pattern: PatternResult,
): InsightObservation[] {
  const observations: InsightObservation[] = [];

  for (const change of pattern.changes) {
    const m = change.baselineDetail;
    const meta = METRICS[change.key];
    const dev = m.deviationPct;
    const absDev = Math.abs(dev);

    if (change.level === "normal" || absDev < 5) {
      observations.push({
        key: change.key,
        label: meta.label,
        level: "stable",
        text: `${meta.label} has remained stable near your baseline of ${m.baseline.toFixed(meta.decimals)} ${meta.unit}.`,
      });
      continue;
    }

    const direction = dev < 0 ? "below" : "above";
    const verb = change.direction === "down" ? "decreased" : "increased";
    const duration = pattern.durationDays;
    const durationText =
      duration >= 2
        ? ` for the last ${duration} days`
        : " over the recent window";

    observations.push({
      key: change.key,
      label: meta.label,
      level: change.level,
      text:
        change.level === "significant"
          ? `${meta.label} has ${verb} by ${absDev.toFixed(0)}% from your baseline (${m.baseline.toFixed(meta.decimals)} → ${m.recent.toFixed(meta.decimals)} ${meta.unit})${durationText}. This is a significant change worth monitoring.`
          : `${meta.label} is ${absDev.toFixed(0)}% ${direction} your baseline of ${m.baseline.toFixed(meta.decimals)} ${meta.unit}.`,
    });
  }

  observations.sort((a, b) => {
    const order: Record<ChangeLevel | "stable", number> = {
      significant: 0,
      mild: 1,
      normal: 2,
      stable: 3,
    };
    return order[a.level] - order[b.level];
  });

  return observations;
}

/** Per-day label used by the Timeline view. */
export interface TimelinePoint {
  date: string;
  label: string;
  level: ChangeLevel | "recovering";
  detail: string;
  record: DailyRecord;
}

export function buildTimeline(
  records: DailyRecord[],
  baseline: BaselineResult,
  days = 14,
): TimelinePoint[] {
  const window = records.slice(-days);
  const points: TimelinePoint[] = [];

  window.forEach((record, index) => {
    const perMetric = METRIC_KEYS.map((key) => ({
      key,
      dev: dayDeviation(record, baseline, key),
    })).filter((x) => x.dev !== null) as {
      key: MetricKey;
      dev: { deviationPct: number; adverseZ: number };
    }[];

    const adverse = perMetric.filter((x) => x.dev.adverseZ >= MILD_Z);
    const score = perMetric.reduce(
      (acc, x) => acc + Math.max(0, x.dev.adverseZ),
      0,
    );
    const prev = points[index - 1];

    let level: TimelinePoint["level"] = "normal";
    let label = "Normal";
    if (score >= 4 && adverse.length >= 2) {
      level = "significant";
      label = "Unusual pattern detected";
    } else if (adverse.length >= 1) {
      level = "mild";
      label = adverse
        .map(
          (a) =>
            `${METRICS[a.key].label} ${a.dev.deviationPct < 0 ? "decreased" : "increased"}`,
        )
        .slice(0, 2)
        .join(" · ");
    }
    if (
      level !== "significant" &&
      prev &&
      (prev.level === "significant" || prev.level === "recovering") &&
      score < 3
    ) {
      level = "recovering";
      label = "Pattern returning toward baseline";
    }

    const detail = perMetric
      .map(
        (x) =>
          `${METRICS[x.key].label} ${x.dev.deviationPct >= 0 ? "+" : ""}${x.dev.deviationPct.toFixed(0)}%`,
      )
      .join(" · ");

    points.push({ date: record.date, label, level, detail, record });
  });

  return points;
}