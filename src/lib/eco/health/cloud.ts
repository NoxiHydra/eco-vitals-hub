import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import {
  ALLOWED_DOCUMENT_MIME,
  DEFAULT_PREFS,
  DOCUMENT_BUCKET,
  MAX_DOCUMENT_BYTES,
  type Checkin,
  type CustomReminder,
  type DocumentCategory,
  type HealthDocument,
  type NotificationPrefs,
  type Symptom,
} from "./types";

interface CheckinRow {
  date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  energy: number | null;
  stress: number | null;
  mood: number | null;
  notes: string | null;
}

interface SymptomRow {
  id: string;
  name: string;
  severity: number;
  started_on: string;
  duration_days: number | null;
  notes: string | null;
  created_at: string;
}

interface DocumentRow {
  id: string;
  title: string;
  category: string;
  document_date: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

interface PrefsRow {
  checkin_reminder_enabled: boolean;
  checkin_reminder_time: string;
  unusual_reading_alerts: boolean;
  weekly_recap_enabled: boolean;
  custom_reminders: Json;
}

const CATEGORY_VALUES: DocumentCategory[] = [
  "prescription",
  "lab_report",
  "medical_document",
  "imaging",
  "other",
];

function nonNegative(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function inScale(value: number | null | undefined, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(1, Math.round(value)));
}

function checkinFromRow(row: CheckinRow): Checkin {
  return {
    date: row.date,
    sleepHours: row.sleep_hours ?? undefined,
    sleepQuality: row.sleep_quality ?? undefined,
    energy: row.energy ?? undefined,
    stress: row.stress ?? undefined,
    mood: row.mood ?? undefined,
    notes: row.notes ?? undefined,
  };
}

function symptomFromRow(row: SymptomRow): Symptom {
  return {
    id: row.id,
    name: row.name,
    severity: row.severity,
    startedOn: row.started_on,
    durationDays: row.duration_days ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}

function documentFromRow(row: DocumentRow): HealthDocument {
  return {
    id: row.id,
    title: row.title,
    category: CATEGORY_VALUES.includes(row.category as DocumentCategory)
      ? (row.category as DocumentCategory)
      : "other",
    documentDate: row.document_date,
    storagePath: row.storage_path,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    createdAt: row.created_at,
  };
}

function customRemindersFromJson(value: Json): CustomReminder[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const id = typeof item["id"] === "string" ? item["id"] : "";
    const label = typeof item["label"] === "string" ? item["label"] : "";
    const time = typeof item["time"] === "string" ? item["time"] : "";
    const enabled = item["enabled"] === true;
    if (!id || !label || !/^\d{2}:\d{2}$/.test(time)) return [];
    return [{ id, label, time, enabled }];
  });
}

function prefsFromRow(row: PrefsRow): NotificationPrefs {
  const time = row.checkin_reminder_time ?? DEFAULT_PREFS.checkinReminderTime;
  return {
    checkinReminderEnabled: row.checkin_reminder_enabled,
    checkinReminderTime: /^\d{2}:\d{2}/.test(time)
      ? time.slice(0, 5)
      : DEFAULT_PREFS.checkinReminderTime,
    unusualReadingAlerts: row.unusual_reading_alerts,
    weeklyRecapEnabled: row.weekly_recap_enabled,
    customReminders: customRemindersFromJson(row.custom_reminders),
  };
}

export interface HealthExtras {
  checkins: Checkin[];
  symptoms: Symptom[];
  documents: HealthDocument[];
  prefs: NotificationPrefs;
  /** True when the account row exists (vs. pure defaults). */
  hasPrefsRow: boolean;
}

/** Reads every Health Intelligence record for the signed-in account. RLS scopes rows to the user. */
export async function pullHealthExtras(userId: string): Promise<HealthExtras> {
  const [checkinsRes, symptomsRes, docsRes, prefsRes] = await Promise.all([
    supabase
      .from("health_checkins")
      .select("date, sleep_hours, sleep_quality, energy, stress, mood, notes")
      .eq("user_id", userId)
      .order("date", { ascending: false }),
    supabase
      .from("health_symptoms")
      .select("id, name, severity, started_on, duration_days, notes, created_at")
      .eq("user_id", userId)
      .order("started_on", { ascending: false }),
    supabase
      .from("health_documents")
      .select("id, title, category, document_date, storage_path, mime_type, size_bytes, created_at")
      .eq("user_id", userId)
      .order("document_date", { ascending: false }),
    supabase
      .from("health_notification_preferences")
      .select(
        "checkin_reminder_enabled, checkin_reminder_time, unusual_reading_alerts, weekly_recap_enabled, custom_reminders",
      )
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (checkinsRes.error) throw checkinsRes.error;
  if (symptomsRes.error) throw symptomsRes.error;
  if (docsRes.error) throw docsRes.error;
  if (prefsRes.error) throw prefsRes.error;

  return {
    checkins: (checkinsRes.data ?? []).map((row) => checkinFromRow(row as CheckinRow)),
    symptoms: (symptomsRes.data ?? []).map((row) => symptomFromRow(row as SymptomRow)),
    documents: (docsRes.data ?? []).map((row) => documentFromRow(row as DocumentRow)),
    prefs: prefsRes.data ? prefsFromRow(prefsRes.data as PrefsRow) : { ...DEFAULT_PREFS },
    hasPrefsRow: Boolean(prefsRes.data),
  };
}

export async function upsertCheckin(userId: string, checkin: Checkin): Promise<Checkin> {
  const notes = checkin.notes?.trim().slice(0, 2000);
  const { data, error } = await supabase
    .from("health_checkins")
    .upsert(
      {
        user_id: userId,
        date: checkin.date,
        sleep_hours: nonNegative(checkin.sleepHours),
        sleep_quality: inScale(checkin.sleepQuality, 5),
        energy: inScale(checkin.energy, 5),
        stress: inScale(checkin.stress, 5),
        mood: inScale(checkin.mood, 5),
        notes: notes ? notes : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,date" },
    )
    .select("date, sleep_hours, sleep_quality, energy, stress, mood, notes")
    .single();
  if (error) throw error;
  return checkinFromRow(data as CheckinRow);
}

export async function deleteCheckin(userId: string, date: string): Promise<void> {
  const { error } = await supabase
    .from("health_checkins")
    .delete()
    .eq("user_id", userId)
    .eq("date", date);
  if (error) throw error;
}

export async function insertSymptom(
  userId: string,
  input: {
    name: string;
    severity: number;
    startedOn: string;
    durationDays?: number | undefined;
    notes?: string | undefined;
  },
): Promise<Symptom> {
  const name = input.name.trim().slice(0, 120);
  const notes = input.notes?.trim().slice(0, 1000);
  const { data, error } = await supabase
    .from("health_symptoms")
    .insert({
      user_id: userId,
      name,
      severity: inScale(input.severity, 5) ?? 3,
      started_on: input.startedOn,
      duration_days:
        typeof input.durationDays === "number" && Number.isFinite(input.durationDays)
          ? Math.min(365, Math.max(0, Math.round(input.durationDays)))
          : null,
      notes: notes ? notes : null,
    })
    .select("id, name, severity, started_on, duration_days, notes, created_at")
    .single();
  if (error) throw error;
  return symptomFromRow(data as SymptomRow);
}

export async function deleteSymptom(userId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from("health_symptoms")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);
  if (error) throw error;
}

export async function upsertPrefs(userId: string, prefs: NotificationPrefs): Promise<void> {
  const { error } = await supabase.from("health_notification_preferences").upsert(
    {
      user_id: userId,
      checkin_reminder_enabled: prefs.checkinReminderEnabled,
      checkin_reminder_time: prefs.checkinReminderTime,
      unusual_reading_alerts: prefs.unusualReadingAlerts,
      weekly_recap_enabled: prefs.weeklyRecapEnabled,
      custom_reminders: prefs.customReminders as unknown as Json,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}

/**
 * Uploads a document to the private bucket first, then records its metadata.
 * The object path is `<user_id>/<id>.<ext>`, which the storage RLS policies require.
 */
export async function uploadHealthDocument(
  userId: string,
  input: { file: File; title: string; category: DocumentCategory; documentDate: string },
): Promise<HealthDocument> {
  const ext = ALLOWED_DOCUMENT_MIME[input.file.type];
  if (!ext) throw new Error("Unsupported file type. Use PDF, PNG, JPG, WEBP, HEIC or HEIF.");
  if (input.file.size <= 0) throw new Error("That file is empty.");
  if (input.file.size > MAX_DOCUMENT_BYTES) throw new Error("That file is larger than 15 MB.");

  const id = crypto.randomUUID();
  const storagePath = `${userId}/${id}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .upload(storagePath, input.file, { contentType: input.file.type, upsert: false });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("health_documents")
    .insert({
      id,
      user_id: userId,
      title: input.title.trim().slice(0, 160),
      category: input.category,
      document_date: input.documentDate,
      storage_path: storagePath,
      mime_type: input.file.type,
      size_bytes: input.file.size,
    })
    .select("id, title, category, document_date, storage_path, mime_type, size_bytes, created_at")
    .single();

  if (error) {
    await supabase.storage.from(DOCUMENT_BUCKET).remove([storagePath]);
    throw error;
  }
  return documentFromRow(data as DocumentRow);
}

export async function deleteHealthDocument(doc: HealthDocument): Promise<void> {
  const { error } = await supabase.from("health_documents").delete().eq("id", doc.id);
  if (error) throw error;
  const { error: storageError } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .remove([doc.storagePath]);
  if (storageError) console.error("[v0] document file cleanup failed", storageError);
}

/** Short-lived signed URL so the private file can be viewed/downloaded by its owner only. */
export async function createDocumentSignedUrl(doc: HealthDocument): Promise<string> {
  const { data, error } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .createSignedUrl(doc.storagePath, 60 * 5);
  if (error || !data) throw error ?? new Error("Could not open that document.");
  return data.signedUrl;
}
