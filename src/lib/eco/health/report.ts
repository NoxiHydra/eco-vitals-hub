import { jsPDF } from "jspdf";

import { buildActionPlan, type ActionPlan } from "../actions";
import type { BaselineResult } from "../baseline";
import type { PatternResult, PatternStatus } from "../patterns";
import { METRICS, formatMetricValue, type DailyRecord } from "../types";
import {
  addDays,
  buildBaselineInsights,
  buildHealthTimeline,
  buildWeekSummary,
  detectUnusualReadings,
  type BaselineOverview,
  type HealthTimeline,
  type UnusualReading,
  type WeekSummary,
} from "./analytics";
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

export type ReportDataSource = "account" | "device";

export interface HealthReportData {
  generatedAt: Date;
  ownerLabel: string;
  dataSource: ReportDataSource;
  demoMode: boolean;
  rangeDays: number;
  overview: BaselineOverview;
  baseline: BaselineResult;
  pattern: PatternResult;
  actionPlan: ActionPlan;
  unusual: UnusualReading[];
  weeks: WeekSummary[];
  checkins: Checkin[];
  symptoms: Symptom[];
  documents: HealthDocument[];
  timeline: HealthTimeline;
}

export interface ReportSection {
  heading: string;
  lines: string[];
}

const RANGE_DAYS = 30;

export function patternStatusLabel(status: PatternStatus): string {
  switch (status) {
    case "insufficient":
      return "Not enough data yet";
    case "normal":
      return "Within your usual range";
    case "change":
      return "A change from your usual baseline";
    case "important":
      return "A persistent change worth mentioning";
  }
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function isNum(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function buildHealthReportData(input: {
  records: DailyRecord[];
  baseline: BaselineResult;
  pattern: PatternResult;
  checkins: Checkin[];
  symptoms: Symptom[];
  documents: HealthDocument[];
  ownerLabel: string;
  dataSource: ReportDataSource;
  demoMode: boolean;
  now?: Date;
}): HealthReportData {
  const now = input.now ?? new Date();
  const today = todayIso(now);
  const overview = buildBaselineInsights(input.records, input.baseline);
  const weeks = [buildWeekSummary({ ...input, now }, 0), buildWeekSummary({ ...input, now }, -1)];
  const unusual = detectUnusualReadings(input.records, input.baseline, {
    sinceDate: addDays(today, -(RANGE_DAYS - 1)),
    limit: 10,
  });
  const timeline = buildHealthTimeline({ ...input, days: RANGE_DAYS, now });

  return {
    generatedAt: now,
    ownerLabel: input.ownerLabel,
    dataSource: input.dataSource,
    demoMode: input.demoMode,
    rangeDays: RANGE_DAYS,
    overview,
    baseline: input.baseline,
    pattern: input.pattern,
    actionPlan: buildActionPlan(input.pattern),
    unusual,
    weeks,
    checkins: input.checkins,
    symptoms: input.symptoms,
    documents: input.documents,
    timeline,
  };
}

/** Structured, plain-language report content shared by the on-screen preview and the PDF. */
export function buildReportSections(data: HealthReportData): ReportSection[] {
  const sections: ReportSection[] = [];
  const today = todayIso(data.generatedAt);
  const recentCutoff = addDays(today, -13);
  const recentCheckins = data.checkins.filter((checkin) => checkin.date >= recentCutoff);

  const sourceLabel = data.demoMode
    ? "Demo mode — simulated readings"
    : data.dataSource === "account"
      ? "Signed-in account data"
      : "Data stored on this device";

  const trackedRange = data.overview.firstDate
    ? `${plural(data.overview.daysTracked, "day")} tracked (${formatIsoDate(data.overview.firstDate)} to ${formatIsoDate(data.overview.lastDate ?? data.overview.firstDate)})`
    : "no daily readings logged yet";

  sections.push({
    heading: "At a glance",
    lines: [
      data.pattern.headline,
      data.pattern.summary,
      `Source: ${sourceLabel}. Range: last ${data.rangeDays} days · ${trackedRange}.`,
      `Check-ins on file: ${plural(data.checkins.length, "day")} · Symptoms logged: ${data.symptoms.length} · Documents stored: ${data.documents.length}.`,
    ],
  });

  const baselineLines: string[] = [];
  if (data.overview.insufficient) {
    baselineLines.push(
      `Your baseline is still forming (${plural(data.overview.daysTracked, "day")} of readings so far). About ${data.overview.requiredDays} days make it reliable.`,
    );
  }
  for (const metric of data.overview.metrics) {
    const pct = Math.round(metric.deviationPct);
    baselineLines.push(
      `${metric.label}: recent average ${formatMetricValue(metric.key, metric.recent)} ${metric.unit} vs personal baseline ${formatMetricValue(metric.key, metric.baseline)} ${metric.unit} (${pct >= 0 ? "+" : ""}${pct}%) — ${metric.statusText}.`,
    );
    baselineLines.push(`  ${metric.explanation}`);
    baselineLines.push(`  ${metric.trendDetail}`);
  }
  for (const key of data.overview.missing) {
    baselineLines.push(`${METRICS[key].label}: not enough data yet to build a baseline.`);
  }
  if (baselineLines.length === 0) baselineLines.push("No daily readings have been logged yet.");
  sections.push({ heading: "Personal baseline vs recent", lines: baselineLines });

  const patternLines = [
    `Status: ${patternStatusLabel(data.pattern.status)} · signal strength ${data.pattern.strength}/100 (${data.pattern.strengthLabel}). Signal strength is not a medical confidence value.`,
    data.pattern.durationDays > 0
      ? `Unusual readings have repeated for about ${plural(data.pattern.durationDays, "day")}.`
      : "No repeating streak of unusual readings was detected.",
    data.pattern.drivers.length > 0
      ? `Signals above your baseline: ${data.pattern.drivers
          .map(
            (driver) =>
              `${driver.label} (${driver.direction === "flat" ? "steady" : driver.direction}, ${driver.level})`,
          )
          .join(", ")}.`
      : "No single signal stands out above your personal baseline.",
  ];
  sections.push({ heading: "Detected pattern", lines: patternLines });

  const unusualLines =
    data.unusual.length > 0
      ? data.unusual.map((reading) => {
          const decimals = reading.metric === "sleepHours" ? 1 : 0;
          return `• ${formatIsoDate(reading.date)} — ${reading.label}: ${formatNumber(reading.value, decimals)} ${reading.unit} vs usual ${formatNumber(reading.baseline, decimals)} ${reading.unit} (${reading.level}, ${reading.direction} your baseline).`;
        })
      : ["None of your readings sat clearly outside your usual range in this window."];
  sections.push({ heading: `Unusual readings (last ${data.rangeDays} days)`, lines: unusualLines });

  const weekLines: string[] = [];
  for (const week of data.weeks) {
    weekLines.push(`${week.title} · ${formatIsoDate(week.start)} – ${formatIsoDate(week.end)}`);
    if (week.highlights.length === 0) {
      weekLines.push("• Nothing logged in this week.");
    } else {
      for (const highlight of week.highlights) weekLines.push(`• ${highlight.text}`);
    }
  }
  sections.push({ heading: "Weekly recap", lines: weekLines });

  const checkinLines: string[] = [];
  checkinLines.push(`Check-ins logged in the last 14 days: ${recentCheckins.length}.`);
  const avg = {
    sleepHours: mean(recentCheckins.map((c) => c.sleepHours).filter(isNum)),
    sleepQuality: mean(recentCheckins.map((c) => c.sleepQuality).filter(isNum)),
    energy: mean(recentCheckins.map((c) => c.energy).filter(isNum)),
    stress: mean(recentCheckins.map((c) => c.stress).filter(isNum)),
    mood: mean(recentCheckins.map((c) => c.mood).filter(isNum)),
  };
  if (avg.sleepHours !== null)
    checkinLines.push(`Sleep: ${avg.sleepHours.toFixed(1)} h per night on average.`);
  for (const key of ["sleepQuality", "energy", "stress", "mood"] as const) {
    const value = avg[key];
    if (value !== null) {
      checkinLines.push(
        `${CHECKIN_SCALES[key].label}: ${value.toFixed(1)}/5 (${scaleLabel(key, value)}) on average.`,
      );
    }
  }
  if (recentCheckins.length === 0) {
    checkinLines.push("No check-ins logged in the last 14 days.");
  } else {
    const noted = recentCheckins.filter((checkin) => checkin.notes?.trim());
    if (noted.length > 0) {
      checkinLines.push("Your notes:");
      for (const checkin of noted.slice(0, 8)) {
        checkinLines.push(`• ${formatIsoDate(checkin.date)} — ${checkin.notes?.trim()}`);
      }
    }
  }
  sections.push({ heading: "Check-in summary", lines: checkinLines });

  const symptomLines =
    data.symptoms.length > 0
      ? data.symptoms.map((symptom) => {
          const duration = isNum(symptom.durationDays)
            ? `lasted ${plural(symptom.durationDays, "day")}`
            : "duration not set";
          const notes = symptom.notes?.trim();
          return `• ${formatIsoDate(symptom.startedOn)} — ${symptom.name}: severity ${symptom.severity}/5 (${severityLabel(symptom.severity)}), ${duration}.${notes ? ` Note: ${notes}` : ""}`;
        })
      : ["No symptoms have been logged."];
  sections.push({ heading: "Symptom history", lines: symptomLines });

  const documentLines =
    data.documents.length > 0
      ? [
          ...data.documents.map(
            (doc) =>
              `• ${formatIsoDate(doc.documentDate)} — ${doc.title} (${documentCategoryLabel(doc.category)}).`,
          ),
          "File contents stay in your private document vault and are not included in this report.",
        ]
      : ["No documents are stored in your vault."];
  sections.push({ heading: "Documents on file", lines: documentLines });

  sections.push({
    heading: "Safe next steps",
    lines: [
      "Right now:",
      ...data.actionPlan.now.map((line) => `• ${line}`),
      "Today:",
      ...data.actionPlan.today.map((line) => `• ${line}`),
      "Keep an eye on:",
      ...data.actionPlan.monitor.map((line) => `• ${line}`),
      "When to seek help:",
      ...data.actionPlan.seekHelp.map((line) => `• ${line}`),
    ],
  });

  sections.push({
    heading: "Important context",
    lines: [
      data.actionPlan.disclaimer,
      "This report was generated locally in your browser from data you logged. It is not a medical record and not a substitute for professional advice.",
      "Baselines and trends describe your own data over time. They do not prove that anything is wrong, or that any two entries are related.",
    ],
  });

  return sections;
}

function formatNumber(value: number, decimals: number): string {
  return decimals === 0 ? Math.round(value).toLocaleString() : value.toFixed(decimals);
}

export function reportFilename(now: Date): string {
  return `aurollis-health-report-${todayIso(now)}.pdf`;
}

export function buildReportJson(data: HealthReportData): string {
  const payload = {
    generatedAt: data.generatedAt.toISOString(),
    owner: data.ownerLabel,
    source: data.demoMode ? "demo" : data.dataSource,
    rangeDays: data.rangeDays,
    sections: buildReportSections(data),
    baseline: data.overview.metrics.map((metric) => ({
      label: metric.label,
      unit: metric.unit,
      baseline: Number(metric.baseline.toFixed(2)),
      recent: Number(metric.recent.toFixed(2)),
      deviationPct: Number(metric.deviationPct.toFixed(1)),
      trend: metric.trend,
      status: metric.statusText,
    })),
    pattern: {
      status: data.pattern.status,
      strength: data.pattern.strength,
      strengthLabel: data.pattern.strengthLabel,
      durationDays: data.pattern.durationDays,
      headline: data.pattern.headline,
      summary: data.pattern.summary,
    },
    unusual: data.unusual.map((reading) => ({
      date: reading.date,
      metric: reading.metric,
      value: reading.value,
      baseline: Number(reading.baseline.toFixed(2)),
      direction: reading.direction,
      level: reading.level,
    })),
    checkins: data.checkins,
    symptoms: data.symptoms,
    documents: data.documents.map((doc) => ({
      title: doc.title,
      category: doc.category,
      documentDate: doc.documentDate,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

const INK = { r: 15, g: 23, b: 42 };
const MUTED = { r: 82, g: 95, b: 114 };
const ACCENT = { r: 13, g: 116, b: 111 };
const RULE = { r: 214, g: 220, b: 226 };

/**
 * Renders the report as an A4 PDF entirely in the browser (no server upload).
 * Colors are fixed neutrals so the document reads the same independent of app theme.
 */
export async function createHealthReportPdf(data: HealthReportData): Promise<{
  blob: Blob;
  filename: string;
  pageCount: number;
}> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;
  const footerReserve = 46;
  const bottom = pageHeight - margin - footerReserve;
  let y = margin;

  const newPage = () => {
    doc.addPage();
    y = margin;
  };
  const ensure = (needed: number) => {
    if (y + needed > bottom) newPage();
  };

  doc.setFillColor(ACCENT.r, ACCENT.g, ACCENT.b);
  doc.rect(0, 0, pageWidth, 6, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(ACCENT.r, ACCENT.g, ACCENT.b);
  doc.text("AUROLLIS", margin, y + 22);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  doc.text("Generated locally · not a medical device", pageWidth - margin, y + 22, {
    align: "right",
  });

  y += 44;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(INK.r, INK.g, INK.b);
  doc.text("Personal health report", margin, y);
  y += 20;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  const generatedLabel = data.generatedAt.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const sourceLabel = data.demoMode
    ? "Demo mode (simulated readings)"
    : data.dataSource === "account"
      ? "Signed-in account data"
      : "Data stored on this device";
  doc.text(
    `${data.ownerLabel} · ${generatedLabel} · Last ${data.rangeDays} days · ${sourceLabel}`,
    margin,
    y,
  );
  y += 16;
  doc.setDrawColor(RULE.r, RULE.g, RULE.b);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 26;

  for (const section of buildReportSections(data)) {
    ensure(46);
    if (y > margin + 40 && y + 60 > bottom) newPage();

    doc.setFillColor(ACCENT.r, ACCENT.g, ACCENT.b);
    doc.rect(margin, y - 9.5, 3, 12.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(INK.r, INK.g, INK.b);
    doc.text(section.heading, margin + 11, y);
    y += 20;

    for (const rawLine of section.lines) {
      const isBullet = rawLine.startsWith("• ");
      const isSecondary = rawLine.startsWith("  ");
      const isGroupLabel = !isBullet && !isSecondary && rawLine.endsWith(":");
      const text = isBullet ? rawLine.slice(2) : rawLine.trim();
      const indent = isBullet ? 12 : 0;
      doc.setFont("helvetica", isGroupLabel ? "bold" : "normal");
      doc.setFontSize(isSecondary ? 8.7 : 9.6);
      doc.setTextColor(
        isSecondary ? MUTED.r : INK.r,
        isSecondary ? MUTED.g : INK.g,
        isSecondary ? MUTED.b : INK.b,
      );
      const wrapped = doc.splitTextToSize(text, contentWidth - indent) as string[];
      const lineHeight = isSecondary ? 11.5 : 13;
      if (isGroupLabel) ensure(18);
      if (isBullet) {
        doc.setTextColor(ACCENT.r, ACCENT.g, ACCENT.b);
        doc.text("•", margin, y);
        doc.setTextColor(INK.r, INK.g, INK.b);
      }
      for (const line of wrapped) {
        ensure(lineHeight);
        doc.text(line, margin + indent, y);
        y += lineHeight;
      }
    }
    y += 12;
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    const footerY = pageHeight - margin + 6;
    doc.setDrawColor(RULE.r, RULE.g, RULE.b);
    doc.setLineWidth(0.6);
    doc.line(margin, footerY - 14, pageWidth - margin, footerY - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text("Aurollis · Personal health report · Not a diagnosis", margin, footerY);
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, footerY, { align: "right" });
  }

  const blob = doc.output("blob");
  return { blob, filename: reportFilename(data.generatedAt), pageCount };
}
