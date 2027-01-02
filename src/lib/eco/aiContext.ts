import type { BaselineResult } from "./baseline";
import {
  CHECKIN_SCALES,
  CHECKIN_SCALE_KEYS,
  scaleLabel,
  severityLabel,
  type Checkin,
  type Symptom,
} from "./health/types";
import type { PatternResult } from "./patterns";
import { METRICS, METRIC_KEYS, type DailyRecord } from "./types";

/**
 * Serialises the user's real EcoVitals state so the assistant interprets data
 * instead of inventing it. Anything unavailable is stated as unavailable.
 */
export function buildAiContext(input: {
  records: DailyRecord[];
  baseline: BaselineResult;
  pattern: PatternResult;
  demoMode: boolean;
  checkins?: Checkin[];
  symptoms?: Symptom[];
}): string {
  const { records, baseline, pattern, demoMode } = input;
  const lines: string[] = [];

  lines.push(`DATA SOURCE: ${demoMode ? "DEMO / SIMULATED history" : "user-logged data"}`);
  lines.push(`TOTAL DAYS LOGGED: ${records.length}`);
  lines.push(
    `WINDOWS: baseline = previous ${baseline.baselineWindowDays} logged days, recent = last ${baseline.recentWindowDays} logged days`,
  );
  lines.push(`STATUS: ${pattern.status} — ${pattern.headline}`);
  lines.push(
    `PATTERN STRENGTH: ${pattern.strength}/100 (${pattern.strengthLabel}); duration ${pattern.durationDays} day(s); persistent: ${pattern.persistent}`,
  );
  lines.push("METRICS:");

  for (const key of METRIC_KEYS) {
    const m = baseline.metrics[key];
    const meta = METRICS[key];
    if (!m) {
      lines.push(`- ${meta.label}: NO DATA AVAILABLE`);
      continue;
    }
    const change = pattern.changes.find((c) => c.key === key);
    lines.push(
      `- ${meta.label}: baseline ${m.baseline.toFixed(meta.decimals)} ${meta.unit}, recent ${m.recent.toFixed(meta.decimals)} ${meta.unit}, deviation ${m.deviationPct >= 0 ? "+" : ""}${m.deviationPct.toFixed(1)}%, personal range ${m.low.toFixed(meta.decimals)}–${m.high.toFixed(meta.decimals)} ${meta.unit}, change level ${change?.level ?? "unknown"}`,
    );
  }

  const recent = records.slice(-7);
  lines.push("LAST LOGGED DAYS:");
  for (const r of recent) {
    lines.push(
      `- ${r.date}: sleep ${r.sleepHours ?? "n/a"} h, steps ${r.steps ?? "n/a"}, water ${r.waterMl ?? "n/a"} ml, resting HR ${r.restingHr ?? "n/a"} BPM`,
    );
  }

  const checkins = input.checkins ?? [];
  lines.push("SELF-REPORTED DAILY CHECK-INS (most recent first):");
  if (checkins.length === 0) {
    lines.push("- none logged");
  } else {
    for (const c of checkins.slice(0, 7)) {
      const parts: string[] = [];
      if (typeof c.sleepHours === "number") parts.push(`sleep ${c.sleepHours.toFixed(1)} h`);
      for (const key of CHECKIN_SCALE_KEYS) {
        const value = c[key];
        if (typeof value === "number") {
          parts.push(`${CHECKIN_SCALES[key].label} ${value}/5 (${scaleLabel(key, value)})`);
        }
      }
      const note = c.notes?.trim();
      lines.push(
        `- ${c.date}: ${parts.length > 0 ? parts.join(", ") : "no ratings"}${note ? ` — note: "${note}"` : ""}`,
      );
    }
  }

  const symptoms = input.symptoms ?? [];
  lines.push("SELF-REPORTED SYMPTOMS (observations, not diagnoses):");
  if (symptoms.length === 0) {
    lines.push("- none logged");
  } else {
    for (const s of symptoms.slice(0, 8)) {
      const duration =
        typeof s.durationDays === "number" ? `lasted ${s.durationDays} day(s)` : "duration not set";
      const note = s.notes?.trim();
      lines.push(
        `- ${s.startedOn}: ${s.name}, severity ${s.severity}/5 (${severityLabel(s.severity)}), ${duration}${note ? ` — note: "${note}"` : ""}`,
      );
    }
  }

  return lines.join("\n");
}
