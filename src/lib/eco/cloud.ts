import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import type { AidReport, BmiRecord, DailyRecord, EcoDataset, EnvironmentReading } from "./types";

interface DailyRow {
  date: string;
  sleep_hours: number | null;
  steps: number | null;
  water_ml: number | null;
  resting_hr: number | null;
  environment: Json;
  simulated: boolean;
}

interface BmiRow {
  id: string;
  recorded_at: string;
  age: number | null;
  height_cm: number;
  weight_kg: number;
  bmi: number;
  status: string;
}

interface AidRow {
  id: string;
  recorded_at: string;
  type: string;
  location: string;
  description: string;
}

type DailyInsert = {
  user_id: string;
  date: string;
  sleep_hours: number | null;
  steps: number | null;
  water_ml: number | null;
  resting_hr: number | null;
  environment: Json | null;
  simulated: boolean;
};

type BmiInsert = {
  user_id: string;
  id: string;
  recorded_at: string;
  age: number | null;
  height_cm: number;
  weight_kg: number;
  bmi: number;
  status: string;
};

type AidInsert = {
  user_id: string;
  id: string;
  recorded_at: string;
  type: string;
  location: string;
  description: string;
};

function nonNegative(value: number | undefined, integer = false): number | null {
  if (value === undefined || !Number.isFinite(value) || value < 0) return null;
  return integer ? Math.round(value) : value;
}

function toEnvironmentJson(environment: EnvironmentReading | undefined): Json | null {
  if (!environment) return null;
  const clean: { [key: string]: Json | undefined } = {};
  if (environment.temperatureC !== undefined && Number.isFinite(environment.temperatureC)) {
    clean["temperatureC"] = environment.temperatureC;
  }
  if (environment.humidity !== undefined && Number.isFinite(environment.humidity)) {
    clean["humidity"] = environment.humidity;
  }
  if (environment.aqi !== undefined && Number.isFinite(environment.aqi)) {
    clean["aqi"] = environment.aqi;
  }
  if (environment.source) clean["source"] = environment.source;
  return clean;
}

function parseEnvironment(value: Json | null): EnvironmentReading | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as { [key: string]: Json | undefined };
  const environment: EnvironmentReading = {};
  if (typeof record["temperatureC"] === "number") environment.temperatureC = record["temperatureC"];
  if (typeof record["humidity"] === "number") environment.humidity = record["humidity"];
  if (typeof record["aqi"] === "number") environment.aqi = record["aqi"];
  const source = record["source"];
  if (source === "manual" || source === "sensor" || source === "simulated") {
    environment.source = source;
  }
  return environment;
}

function toDailyRow(userId: string, record: DailyRecord): DailyInsert {
  return {
    user_id: userId,
    date: record.date,
    sleep_hours: nonNegative(record.sleepHours),
    steps: nonNegative(record.steps, true),
    water_ml: nonNegative(record.waterMl, true),
    resting_hr: nonNegative(record.restingHr, true),
    environment: toEnvironmentJson(record.environment),
    simulated: record.simulated ?? false,
  };
}

function toBmiRow(userId: string, record: BmiRecord): BmiInsert {
  return {
    user_id: userId,
    id: record.id,
    recorded_at: record.date,
    age: record.age !== undefined && Number.isFinite(record.age) ? Math.round(record.age) : null,
    height_cm: record.heightCm,
    weight_kg: record.weightKg,
    bmi: record.bmi,
    status: record.status,
  };
}

function toAidRow(userId: string, report: AidReport): AidInsert {
  return {
    user_id: userId,
    id: report.id,
    recorded_at: report.date,
    type: report.type,
    location: report.location,
    description: report.description,
  };
}

function toDailyRecord(row: DailyRow): DailyRecord {
  return {
    date: row.date,
    sleepHours: row.sleep_hours ?? undefined,
    steps: row.steps ?? undefined,
    waterMl: row.water_ml ?? undefined,
    restingHr: row.resting_hr ?? undefined,
    environment: parseEnvironment(row.environment) ?? undefined,
    simulated: row.simulated || undefined,
  };
}

function toBmiRecord(row: BmiRow): BmiRecord {
  return {
    id: row.id,
    date: row.recorded_at,
    age: row.age ?? undefined,
    heightCm: row.height_cm,
    weightKg: row.weight_kg,
    bmi: row.bmi,
    status: row.status,
  };
}

function toAidReport(row: AidRow): AidReport {
  return {
    id: row.id,
    date: row.recorded_at,
    type: row.type,
    location: row.location,
    description: row.description,
  };
}

export interface AccountDataset {
  dataset: EcoDataset;
  initialized: boolean;
}

/** Load everything saved to the signed-in account. Throws on any failed query. */
export async function pullAccountDataset(userId: string): Promise<AccountDataset> {
  const [profile, daily, bmi, aid] = await Promise.all([
    supabase
      .from("health_profiles")
      .select("dataset_initialized_at")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("health_daily_records")
      .select("date, sleep_hours, steps, water_ml, resting_hr, environment, simulated")
      .eq("user_id", userId)
      .order("date", { ascending: true }),
    supabase
      .from("health_bmi_records")
      .select("id, recorded_at, age, height_cm, weight_kg, bmi, status")
      .eq("user_id", userId)
      .order("recorded_at", { ascending: false }),
    supabase
      .from("health_aid_reports")
      .select("id, recorded_at, type, location, description")
      .eq("user_id", userId)
      .order("recorded_at", { ascending: false }),
  ]);

  if (profile.error) throw profile.error;
  if (daily.error) throw daily.error;
  if (bmi.error) throw bmi.error;
  if (aid.error) throw aid.error;

  return {
    initialized: Boolean(profile.data?.dataset_initialized_at),
    dataset: {
      records: (daily.data ?? []).map(toDailyRecord),
      bmi: (bmi.data ?? []).map(toBmiRecord),
      aid: (aid.data ?? []).map(toAidReport),
    },
  };
}

/**
 * Copy the on-device dataset into an account that has never stored data, then mark
 * the profile initialized so later sign-ins restore from the account instead.
 */
export async function seedAccountDataset(userId: string, dataset: EcoDataset): Promise<void> {
  if (dataset.records.length > 0) {
    const { error } = await supabase
      .from("health_daily_records")
      .upsert(dataset.records.map((record) => toDailyRow(userId, record)), {
        onConflict: "user_id,date",
      });
    if (error) throw error;
  }
  if (dataset.bmi.length > 0) {
    const { error } = await supabase
      .from("health_bmi_records")
      .upsert(dataset.bmi.map((record) => toBmiRow(userId, record)), {
        onConflict: "user_id,id",
      });
    if (error) throw error;
  }
  if (dataset.aid.length > 0) {
    const { error } = await supabase
      .from("health_aid_reports")
      .upsert(dataset.aid.map((report) => toAidRow(userId, report)), {
        onConflict: "user_id,id",
      });
    if (error) throw error;
  }

  const { error } = await supabase
    .from("health_profiles")
    .upsert(
      { id: userId, dataset_initialized_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  if (error) throw error;
}

export async function saveDailyRecord(userId: string, record: DailyRecord): Promise<void> {
  const { error } = await supabase
    .from("health_daily_records")
    .upsert(toDailyRow(userId, record), { onConflict: "user_id,date" });
  if (error) throw error;
}

export async function saveBmiRecord(userId: string, record: BmiRecord): Promise<void> {
  const { error } = await supabase
    .from("health_bmi_records")
    .upsert(toBmiRow(userId, record), { onConflict: "user_id,id" });
  if (error) throw error;
}

export async function saveAidReport(userId: string, report: AidReport): Promise<void> {
  const { error } = await supabase
    .from("health_aid_reports")
    .upsert(toAidRow(userId, report), { onConflict: "user_id,id" });
  if (error) throw error;
}

export async function deleteDailyRecords(userId: string): Promise<void> {
  const { error } = await supabase.from("health_daily_records").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function deleteBmiRecords(userId: string): Promise<void> {
  const { error } = await supabase.from("health_bmi_records").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function deleteAidReports(userId: string): Promise<void> {
  const { error } = await supabase.from("health_aid_reports").delete().eq("user_id", userId);
  if (error) throw error;
}
