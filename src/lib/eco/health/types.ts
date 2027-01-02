/**
 * Health Intelligence data layer types: daily check-ins, tracked symptoms,
 * the private document vault and smart notification preferences.
 *
 * Daily vitals stay in `DailyRecord` (lib/eco/types.ts) and are never duplicated here.
 */

export type CheckinScaleKey = "sleepQuality" | "energy" | "stress" | "mood";

export const CHECKIN_SCALES: Record<
  CheckinScaleKey,
  { label: string; low: string; high: string; options: readonly string[] }
> = {
  sleepQuality: {
    label: "Sleep quality",
    low: "Poor",
    high: "Excellent",
    options: ["Poor", "Fair", "Okay", "Good", "Excellent"],
  },
  energy: {
    label: "Energy",
    low: "Drained",
    high: "Energetic",
    options: ["Drained", "Low", "Okay", "Good", "Energetic"],
  },
  stress: {
    label: "Stress",
    low: "Very calm",
    high: "Very stressed",
    options: ["Very calm", "Calm", "Moderate", "High", "Very high"],
  },
  mood: {
    label: "Mood",
    low: "Low",
    high: "Great",
    options: ["Low", "Uneven", "Okay", "Good", "Great"],
  },
};

export const CHECKIN_SCALE_KEYS = Object.keys(CHECKIN_SCALES) as CheckinScaleKey[];

export interface Checkin {
  /** ISO date, YYYY-MM-DD. One check-in per day. */
  date: string;
  sleepHours?: number | undefined;
  sleepQuality?: number | undefined;
  energy?: number | undefined;
  stress?: number | undefined;
  mood?: number | undefined;
  notes?: string | undefined;
}

export type DocumentCategory =
  "prescription" | "lab_report" | "medical_document" | "imaging" | "other";

export const DOCUMENT_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: "prescription", label: "Prescription" },
  { value: "lab_report", label: "Lab report" },
  { value: "medical_document", label: "Medical document" },
  { value: "imaging", label: "Imaging" },
  { value: "other", label: "Other" },
];

export function documentCategoryLabel(category: DocumentCategory): string {
  return DOCUMENT_CATEGORIES.find((item) => item.value === category)?.label ?? "Other";
}

/** Private storage bucket for uploaded medical documents. */
export const DOCUMENT_BUCKET = "health-documents";
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const ALLOWED_DOCUMENT_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};
export const DOCUMENT_ACCEPT = Object.keys(ALLOWED_DOCUMENT_MIME).join(",");

export interface HealthDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  /** ISO date the document refers to (e.g. test date, prescription date). */
  documentDate: string;
  /** Object path inside the private `health-documents` bucket. */
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface Symptom {
  id: string;
  name: string;
  /** 1 (very mild) to 5 (severe). */
  severity: number;
  /** ISO date the symptom started. */
  startedOn: string;
  /** How many days it lasted. Undefined while ongoing / unknown. */
  durationDays?: number | undefined;
  notes?: string | undefined;
  createdAt: string;
}

export const SEVERITY_LABELS = ["Very mild", "Mild", "Moderate", "Strong", "Severe"] as const;

export function severityLabel(severity: number): string {
  return SEVERITY_LABELS[Math.min(5, Math.max(1, Math.round(severity))) - 1] ?? "Moderate";
}

export function scaleLabel(key: CheckinScaleKey, value: number | undefined): string {
  if (typeof value !== "number") return "—";
  const options = CHECKIN_SCALES[key].options;
  return options[Math.min(options.length, Math.max(1, Math.round(value))) - 1] ?? "—";
}

export interface CustomReminder {
  id: string;
  label: string;
  /** Local time, HH:mm. */
  time: string;
  enabled: boolean;
}

export interface NotificationPrefs {
  checkinReminderEnabled: boolean;
  /** Local time, HH:mm. */
  checkinReminderTime: string;
  unusualReadingAlerts: boolean;
  weeklyRecapEnabled: boolean;
  customReminders: CustomReminder[];
}

export const DEFAULT_PREFS: NotificationPrefs = {
  checkinReminderEnabled: true,
  checkinReminderTime: "20:00",
  unusualReadingAlerts: true,
  weeklyRecapEnabled: true,
  customReminders: [],
};

export const MAX_CUSTOM_REMINDERS = 6;

export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatIsoDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
