import type { BaselineResult, MetricBaseline } from "../baseline";
import {
  METRICS,
  METRIC_KEYS,
  formatMetricValue,
  type DailyRecord,
  type MetricKey,
} from "../types";
import {
  CHECKIN_SCALES,
  documentCategoryLabel,
  formatIsoDate,
  scaleLabel,
  severityLabel,
  todayIso,
  type Checkin,
  type HealthDocument,
  type Symptom,
} from "./types";

/* ------------------------------------------------------------------ dates */

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole days from `b` to `a` (positive when `a` is later). */
export function diffDays(a: string, b: string): number {
  const first = Date.parse(`${a}T00:00:00Z`);
  const second = Date.parse(`${b}T00:00:00Z`);
  return Math.round((first - second) / 86_400_000);
}

/** Monday of the ISO week containing `iso`. */
export function weekStartIso(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  const offset = (date.getUTCDay() + 6) % 7;
  return addDays(iso, -offset);
}

/* ---------------------------------------------------------------- helpers */

type Level = "normal" | "mild" | "significant";

function isNum(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function levelForZ(absZ: number): Level {
  if (absZ >= 2) return "significant";
  if (absZ >= 1) return "mild";
  return "normal";
}

function changeLevel(adverseZ: number): Level {
  if (adverseZ >= 2) return "significant";
  if (adverseZ >= 1) return "mild";
  return "normal";
}

/* ------------------------------------------------------- baseline insights */

export interface BaselineInsight {
  key: MetricKey;
  label: string;
  unit: string;
  baseline: number;
  recent: number;
  low: number;
  high: number;
  deviationPct: number;
  adverseZ: number;
  level: Level;
  /** Direction the recent window moved, relative to the personal baseline. */
  direction: "up" | "down" | "flat";
  trend: "rising" | "falling" | "flat";
  trendDetail: string;
  daysOfBaselineData: number;
  daysOfRecentData: number;
  series: { date: string; value: number }[];
  statusText: string;
  explanation: string;
}

export interface BaselineOverview {
  metrics: BaselineInsight[];
  missing: MetricKey[];
  firstDate: string | null;
  lastDate: string | null;
  daysTracked: number;
  /** Days of history needed before the baseline is treated as reliable. */
  requiredDays: number;
  insufficient: boolean;
  baselineWindowDays: number;
  recentWindowDays: number;
}

function trendFor(
  series: { date: string; value: number }[],
  spread: number,
): {
  trend: "rising" | "falling" | "flat";
  trendDetail: string;
} {
  const recent = series.slice(-14);
  if (recent.length < 4) {
    return { trend: "flat", trendDetail: "Not enough readings yet to read a trend." };
  }
  const half = Math.floor(recent.length / 2);
  const earlier = mean(recent.slice(0, half).map((p) => p.value));
  const later = mean(recent.slice(recent.length - half).map((p) => p.value));
  if (earlier === null || later === null) {
    return { trend: "flat", trendDetail: "Not enough readings yet to read a trend." };
  }
  const delta = later - earlier;
  if (delta > spread * 0.4) {
    return { trend: "rising", trendDetail: "Trending up over the latest readings." };
  }
  if (delta < -spread * 0.4) {
    return { trend: "falling", trendDetail: "Trending down over the latest readings." };
  }
  return { trend: "flat", trendDetail: "Holding steady over the latest readings." };
}

function describeMetricInsight(
  meta: (typeof METRICS)[MetricKey],
  baseline: MetricBaseline,
  trend: "rising" | "falling" | "flat",
): { statusText: string; explanation: string } {
  const usual = `${formatMetricValue(meta.key, baseline.baseline)} ${meta.unit}`;
  const recent = `${formatMetricValue(meta.key, baseline.recent)} ${meta.unit}`;
  const low = `${formatMetricValue(meta.key, baseline.low)} ${meta.unit}`;
  const high = `${formatMetricValue(meta.key, baseline.high)} ${meta.unit}`;
  const pct = Math.abs(Math.round(baseline.deviationPct));
  const dirWord = baseline.recent > baseline.baseline ? "above" : "below";
  const trendWord =
    trend === "rising" ? " and trending up" : trend === "falling" ? " and trending down" : "";

  if (baseline.adverseZ >= 1) {
    return {
      statusText:
        baseline.adverseZ >= 2 ? "Outside your usual range" : "Slightly outside your usual range",
      explanation: `Your recent average is ${recent} versus your usual ${usual} — about ${pct}% ${dirWord} your baseline and ${dirWord} your typical range (${low} to ${high})${trendWord}.`,
    };
  }
  if (baseline.adverseZ <= -1) {
    return {
      statusText: "Better than usual",
      explanation: `Your recent average is ${recent} versus your usual ${usual} — about ${pct}% in the healthier direction${trendWord}.`,
    };
  }
  return {
    statusText: "Inside your usual range",
    explanation: `Your recent average is ${recent} versus your usual ${usual}. That stays inside your typical range (${low} to ${high})${trendWord}.`,
  };
}

export function buildBaselineInsights(
  records: DailyRecord[],
  baseline: BaselineResult,
): BaselineOverview {
  const metrics: BaselineInsight[] = [];
  const missing: MetricKey[] = [];
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));

  for (const key of METRIC_KEYS) {
    const meta = METRICS[key];
    const m = baseline.metrics[key];
    if (!m) {
      missing.push(key);
      continue;
    }
    const series = sorted
      .filter((record) => isNum(record[key]))
      .slice(-30)
      .map((record) => ({ date: record.date, value: record[key] as number }));
    const { trend, trendDetail } = trendFor(series, m.spread);
    const { statusText, explanation } = describeMetricInsight(meta, m, trend);
    metrics.push({
      key,
      label: meta.label,
      unit: meta.unit,
      baseline: m.baseline,
      recent: m.recent,
      low: m.low,
      high: m.high,
      deviationPct: m.deviationPct,
      adverseZ: m.adverseZ,
      level: changeLevel(m.adverseZ),
      direction: Math.abs(m.deviationPct) < 2 ? "flat" : m.recent > m.baseline ? "up" : "down",
      trend,
      trendDetail,
      daysOfBaselineData: m.daysOfBaselineData,
      daysOfRecentData: m.daysOfRecentData,
      series,
      statusText,
      explanation,
    });
  }

  const dates = sorted.map((record) => record.date);
  return {
    metrics,
    missing,
    firstDate: dates[0] ?? null,
    lastDate: dates[dates.length - 1] ?? null,
    daysTracked: dates.length,
    requiredDays: 10,
    insufficient: baseline.insufficientData,
    baselineWindowDays: baseline.baselineWindowDays,
    recentWindowDays: baseline.recentWindowDays,
  };
}

/* -------------------------------------------------------- unusual readings */

export interface UnusualReading {
  id: string;
  date: string;
  metric: MetricKey;
  label: string;
  unit: string;
  value: number;
  baseline: number;
  deviationPct: number;
  /** Signed z-score (positive = above your baseline, negative = below). */
  z: number;
  level: Level;
  adverse: boolean;
  direction: "above" | "below";
  text: string;
}

/**
 * Single readings that clearly sit outside the person's own baseline.
 * Only meaningful for a metric that already has a personal baseline.
 */
export function detectUnusualReadings(
  records: DailyRecord[],
  baseline: BaselineResult,
  options?: { sinceDate?: string; limit?: number },
): UnusualReading[] {
  const found: UnusualReading[] = [];
  for (const record of records) {
    if (options?.sinceDate && record.date < options.sinceDate) continue;
    for (const key of METRIC_KEYS) {
      const meta = METRICS[key];
      const m = baseline.metrics[key];
      const value = record[key];
      if (!m || !isNum(value)) continue;
      const z = (value - m.baseline) / m.spread;
      const absZ = Math.abs(z);
      if (absZ < 1) continue;
      const direction = z > 0 ? "above" : "below";
      const adverse = meta.adverseDirection === "down" ? z < 0 : z > 0;
      found.push({
        id: `${record.date}:${key}`,
        date: record.date,
        metric: key,
        label: meta.label,
        unit: meta.unit,
        value,
        baseline: m.baseline,
        deviationPct: m.baseline === 0 ? 0 : ((value - m.baseline) / m.baseline) * 100,
        z,
        level: levelForZ(absZ),
        adverse,
        direction,
        text: `${meta.label} was ${direction} your usual range on ${formatIsoDate(record.date)}: ${formatMetricValue(key, value)} ${meta.unit} versus your usual ${formatMetricValue(key, m.baseline)} ${meta.unit}.`,
      });
    }
  }
  found.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return Math.abs(b.z) - Math.abs(a.z);
  });
  return options?.limit ? found.slice(0, options.limit) : found;
}

/* ------------------------------------------------------------ unified timeline */

export type TimelineCategory = "vital" | "unusual" | "checkin" | "note" | "symptom" | "document";

export const TIMELINE_CATEGORY_LABELS: Record<TimelineCategory, string> = {
  vital: "Vitals",
  unusual: "Unusual reading",
  checkin: "Check-in",
  note: "Notes",
  symptom: "Symptoms",
  document: "Documents",
};

export const TIMELINE_CATEGORY_ORDER: TimelineCategory[] = [
  "vital",
  "unusual",
  "checkin",
  "note",
  "symptom",
  "document",
];

export interface TimelineEvent {
  id: string;
  date: string;
  category: TimelineCategory;
  title: string;
  detail: string;
  tone: "neutral" | "normal" | "mild" | "significant";
}

export interface PossiblePattern {
  id: string;
  from: string;
  to: string;
  label: string;
  note: string;
  events: TimelineEvent[];
}

export interface HealthTimeline {
  events: TimelineEvent[];
  patterns: PossiblePattern[];
  windowDays: number;
  from: string;
  to: string;
}

function describeReadings(record: DailyRecord): string {
  const parts: string[] = [];
  for (const key of METRIC_KEYS) {
    const value = record[key];
    if (!isNum(value)) continue;
    parts.push(`${METRICS[key].label} ${formatMetricValue(key, value)} ${METRICS[key].unit}`);
  }
  return parts.join(" · ");
}

function checkinDetail(checkin: Checkin): string {
  const parts: string[] = [];
  if (isNum(checkin.sleepHours)) parts.push(`Sleep ${checkin.sleepHours.toFixed(1)} h`);
  for (const key of ["sleepQuality", "energy", "stress", "mood"] as const) {
    const value = checkin[key];
    if (isNum(value)) parts.push(`${CHECKIN_SCALES[key].label} ${scaleLabel(key, value)}`);
  }
  return parts.join(" · ");
}

/**
 * One chronological feed of everything a person logs: vitals, check-ins, notes,
 * symptoms, documents and single readings that fall outside their baseline.
 */
export function buildHealthTimeline(input: {
  records: DailyRecord[];
  baseline: BaselineResult;
  checkins: Checkin[];
  symptoms: Symptom[];
  documents: HealthDocument[];
  days?: number;
  now?: Date;
}): HealthTimeline {
  const days = input.days ?? 30;
  const today = todayIso(input.now ?? new Date());
  const from = addDays(today, -(days - 1));
  const events: TimelineEvent[] = [];

  for (const record of input.records) {
    if (record.date < from || record.date > today) continue;
    if (!METRIC_KEYS.some((key) => isNum(record[key]))) continue;
    events.push({
      id: `vital:${record.date}`,
      date: record.date,
      category: "vital",
      title: "Daily readings logged",
      detail: describeReadings(record),
      tone: "neutral",
    });
  }

  for (const reading of detectUnusualReadings(input.records, input.baseline, { sinceDate: from })) {
    events.push({
      id: `unusual:${reading.id}`,
      date: reading.date,
      category: "unusual",
      title: `${reading.label} ${reading.direction === "above" ? "above" : "below"} your usual range`,
      detail: `${formatMetricValue(reading.metric, reading.value)} ${reading.unit} versus your usual ${formatMetricValue(reading.metric, reading.baseline)} ${reading.unit} (${Math.abs(Math.round(reading.deviationPct))}% ${reading.direction}).`,
      tone: reading.level,
    });
  }

  for (const checkin of input.checkins) {
    if (checkin.date < from || checkin.date > today) continue;
    const detail = checkinDetail(checkin);
    if (detail) {
      events.push({
        id: `checkin:${checkin.date}`,
        date: checkin.date,
        category: "checkin",
        title: "Daily check-in",
        detail,
        tone: "neutral",
      });
    }
    const note = checkin.notes?.trim();
    if (note) {
      events.push({
        id: `note:${checkin.date}`,
        date: checkin.date,
        category: "note",
        title: "Health note",
        detail: note,
        tone: "neutral",
      });
    }
  }

  for (const symptom of input.symptoms) {
    if (symptom.startedOn < from || symptom.startedOn > today) continue;
    const duration =
      typeof symptom.durationDays === "number"
        ? `lasted ${symptom.durationDays} day${symptom.durationDays === 1 ? "" : "s"}`
        : "duration not set";
    const notes = symptom.notes?.trim();
    events.push({
      id: `symptom:${symptom.id}`,
      date: symptom.startedOn,
      category: "symptom",
      title: `Symptom: ${symptom.name}`,
      detail: `Severity ${symptom.severity}/5 (${severityLabel(symptom.severity)}) · ${duration}${notes ? ` · ${notes}` : ""}`,
      tone: symptom.severity >= 4 ? "significant" : symptom.severity >= 3 ? "mild" : "neutral",
    });
  }

  for (const doc of input.documents) {
    if (doc.documentDate < from || doc.documentDate > today) continue;
    events.push({
      id: `document:${doc.id}`,
      date: doc.documentDate,
      category: "document",
      title: `Document: ${doc.title}`,
      detail: `${documentCategoryLabel(doc.category)} · added to your private vault`,
      tone: "neutral",
    });
  }

  events.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return a.category.localeCompare(b.category);
  });

  return {
    events,
    patterns: findPossiblePatterns(events),
    windowDays: days,
    from,
    to: today,
  };
}

function clusterLabel(categories: Set<TimelineCategory>): string {
  const hasSymptom = categories.has("symptom");
  const hasUnusual = categories.has("unusual");
  if (hasSymptom && hasUnusual) return "Unusual readings and a symptom logged close together";
  if (hasSymptom) return "A symptom and other entries logged close together";
  if (categories.has("checkin") && categories.has("note")) {
    return "Unusual readings alongside a check-in and note";
  }
  return "Unusual readings alongside a check-in";
}

/**
 * Groups entries that sit within a day of a symptom or an unusual reading.
 * This is a timing observation for the user to reflect on — not a medical finding.
 */
export function findPossiblePatterns(events: TimelineEvent[]): PossiblePattern[] {
  const anchors = events.filter(
    (event) => event.category === "symptom" || event.category === "unusual",
  );
  const patterns: PossiblePattern[] = [];
  const seen = new Set<string>();

  for (const anchor of anchors) {
    const window = events.filter((event) => Math.abs(diffDays(event.date, anchor.date)) <= 1);
    if (window.length < 2) continue;
    const hasSymptom = window.some((event) => event.category === "symptom");
    const hasUnusual = window.some((event) => event.category === "unusual");
    if (!hasSymptom && !hasUnusual) continue;

    const dates = window.map((event) => event.date).sort();
    const from = dates[0] ?? anchor.date;
    const to = dates[dates.length - 1] ?? anchor.date;
    const categories = new Set(window.map((event) => event.category));
    const key = `${from}:${to}:${[...categories].sort().join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);

    patterns.push({
      id: key,
      from,
      to,
      label: clusterLabel(categories),
      note: "These entries sit close together in time. Timing like this is not a medical finding — it is simply something you may want to mention if you talk to a professional.",
      events: window,
    });
  }

  return patterns.sort((a, b) => b.from.localeCompare(a.from));
}

/* --------------------------------------------------------------- weekly recap */

export interface WeekHighlight {
  tone: "good" | "watch" | "neutral";
  text: string;
}

export interface WeekAverages {
  sleepHours: number | null;
  sleepQuality: number | null;
  energy: number | null;
  stress: number | null;
  mood: number | null;
}

export interface WeekSummary {
  start: string;
  end: string;
  title: string;
  weekOffset: number;
  daysTracked: number;
  readingsLogged: number;
  checkinDays: number;
  averages: WeekAverages;
  previousAverages: WeekAverages;
  symptoms: Symptom[];
  unusualCount: number;
  highlights: WeekHighlight[];
}

function inRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

function averageCheckins(checkins: Checkin[]): WeekAverages {
  const pick = (values: (number | undefined)[]) => mean(values.filter(isNum));
  return {
    sleepHours: pick(checkins.map((checkin) => checkin.sleepHours)),
    sleepQuality: pick(checkins.map((checkin) => checkin.sleepQuality)),
    energy: pick(checkins.map((checkin) => checkin.energy)),
    stress: pick(checkins.map((checkin) => checkin.stress)),
    mood: pick(checkins.map((checkin) => checkin.mood)),
  };
}

export function buildWeekSummary(
  input: {
    records: DailyRecord[];
    baseline: BaselineResult;
    checkins: Checkin[];
    symptoms: Symptom[];
    now?: Date;
  },
  weekOffset = 0,
): WeekSummary {
  const today = todayIso(input.now ?? new Date());
  const start = addDays(weekStartIso(today), weekOffset * 7);
  const end = addDays(start, 6);
  const prevStart = addDays(start, -7);
  const prevEnd = addDays(start, -1);

  const records = input.records.filter((record) => inRange(record.date, start, end));
  const checkins = input.checkins.filter((checkin) => inRange(checkin.date, start, end));
  const previousCheckins = input.checkins.filter((checkin) =>
    inRange(checkin.date, prevStart, prevEnd),
  );
  const symptoms = input.symptoms.filter((symptom) => inRange(symptom.startedOn, start, end));
  const unusual = detectUnusualReadings(input.records, input.baseline, { sinceDate: start }).filter(
    (reading) => reading.date <= end,
  );

  const averages = averageCheckins(checkins);
  const previousAverages = averageCheckins(previousCheckins);
  const daysTracked = new Set(records.map((record) => record.date)).size;
  const readingsLogged = records.reduce(
    (count, record) => count + METRIC_KEYS.filter((key) => isNum(record[key])).length,
    0,
  );

  const highlights: WeekHighlight[] = [];

  if (checkins.length === 0 && readingsLogged === 0) {
    highlights.push({
      tone: "neutral",
      text: "Nothing was logged this week. A single check-in is enough to start building the picture again.",
    });
  }

  if (averages.sleepHours !== null) {
    const sleep = averages.sleepHours;
    if (previousAverages.sleepHours !== null) {
      const delta = sleep - previousAverages.sleepHours;
      const unchanged = Math.abs(delta) <= 0.2;
      highlights.push({
        tone: delta > 0.2 ? "good" : delta < -0.5 ? "watch" : "neutral",
        text: unchanged
          ? `Sleep averaged ${sleep.toFixed(1)} h, about the same as the week before.`
          : `Sleep averaged ${sleep.toFixed(1)} h, ${Math.abs(delta).toFixed(1)} h ${delta > 0 ? "more" : "less"} than the week before.`,
      });
    } else {
      highlights.push({ tone: "neutral", text: `Sleep averaged ${sleep.toFixed(1)} h.` });
    }
  }

  if (averages.energy !== null) {
    const text = `Energy averaged ${averages.energy.toFixed(1)}/5`;
    if (previousAverages.energy !== null) {
      const delta = averages.energy - previousAverages.energy;
      highlights.push({
        tone: delta >= 0.4 ? "good" : delta <= -0.4 ? "watch" : "neutral",
        text: `${text} (${delta >= 0 ? "+" : ""}${delta.toFixed(1)} vs the week before).`,
      });
    } else {
      highlights.push({ tone: "neutral", text: `${text}.` });
    }
  }

  if (averages.stress !== null) {
    const text = `Stress averaged ${averages.stress.toFixed(1)}/5`;
    if (previousAverages.stress !== null) {
      const delta = averages.stress - previousAverages.stress;
      highlights.push({
        tone: delta <= -0.4 ? "good" : delta >= 0.4 ? "watch" : "neutral",
        text: `${text} (${delta >= 0 ? "+" : ""}${delta.toFixed(1)} vs the week before).`,
      });
    } else {
      highlights.push({ tone: "neutral", text: `${text}.` });
    }
  }

  if (averages.mood !== null) {
    highlights.push({
      tone: "neutral",
      text: `Mood averaged ${averages.mood.toFixed(1)}/5 (${scaleLabel("mood", averages.mood)}).`,
    });
  }

  if (symptoms.length > 0) {
    const names = symptoms.map((symptom) => symptom.name).join(", ");
    highlights.push({
      tone: "watch",
      text: `${symptoms.length} symptom${symptoms.length === 1 ? "" : "s"} logged: ${names}.`,
    });
  }

  if (unusual.length > 0) {
    highlights.push({
      tone: unusual.some((reading) => reading.adverse) ? "watch" : "neutral",
      text: `${unusual.length} reading${unusual.length === 1 ? "" : "s"} sat outside your usual range.`,
    });
  }

  if (checkins.length > 0) {
    highlights.push({
      tone: checkins.length >= 4 ? "good" : "neutral",
      text: `Check-ins on ${checkins.length} of 7 days.`,
    });
  }

  const title =
    weekOffset === 0
      ? "This week"
      : weekOffset === -1
        ? "Last week"
        : `Week of ${formatIsoDate(start)}`;

  return {
    start,
    end,
    title,
    weekOffset,
    daysTracked,
    readingsLogged,
    checkinDays: checkins.length,
    averages,
    previousAverages,
    symptoms,
    unusualCount: unusual.length,
    highlights,
  };
}

/* ---------------------------------------------------- symptom vs. vitals */

export interface SymptomVitalComparison {
  days: number;
  from: string;
  to: string;
  metrics: {
    key: MetricKey;
    label: string;
    unit: string;
    average: number;
    baseline: number;
    samples: number;
    diffPct: number;
  }[];
  checkin: {
    energy: number | null;
    stress: number | null;
    sleepQuality: number | null;
    days: number;
  };
}

/**
 * Compares the readings logged during a symptom window with the person's own
 * baseline. Intended as a conversation starter, not a causal claim.
 */
export function compareSymptomWithVitals(
  symptom: Symptom,
  records: DailyRecord[],
  baseline: BaselineResult,
  checkins: Checkin[],
): SymptomVitalComparison {
  const span = Math.max(1, symptom.durationDays ?? 1);
  const from = symptom.startedOn;
  const to = addDays(from, span - 1);
  const during = records.filter((record) => inRange(record.date, from, to));

  const metrics: SymptomVitalComparison["metrics"] = [];
  for (const key of METRIC_KEYS) {
    const m = baseline.metrics[key];
    if (!m) continue;
    const values = during.map((record) => record[key]).filter(isNum);
    const average = mean(values);
    if (average === null) continue;
    metrics.push({
      key,
      label: METRICS[key].label,
      unit: METRICS[key].unit,
      average,
      baseline: m.baseline,
      samples: values.length,
      diffPct: m.baseline === 0 ? 0 : ((average - m.baseline) / m.baseline) * 100,
    });
  }

  const duringCheckins = checkins.filter((checkin) => inRange(checkin.date, from, to));
  return {
    days: span,
    from,
    to,
    metrics,
    checkin: {
      energy: mean(duringCheckins.map((checkin) => checkin.energy).filter(isNum)),
      stress: mean(duringCheckins.map((checkin) => checkin.stress).filter(isNum)),
      sleepQuality: mean(duringCheckins.map((checkin) => checkin.sleepQuality).filter(isNum)),
      days: duringCheckins.length,
    },
  };
}
