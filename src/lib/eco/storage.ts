import { HEALTH_LOCAL_KEYS } from "./health/local";
import type { AidReport, BmiRecord, DailyRecord, EcoDataset } from "./types";

const KEY = "ecovitals:dataset:v2";
const DEMO_KEY = "ecovitals:demo:v2";

export const emptyDataset: EcoDataset = { records: [], bmi: [], aid: [] };

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Legacy EcoVitals pages stored their own keys — import them once. */
function migrateLegacy(): EcoDataset {
  const legacyHealth = safeParse<
    { date?: string; heartRate?: number; steps?: number; waterIntake?: number }[]
  >(localStorage.getItem("healthData"), []);
  const legacyBmi = safeParse<Record<string, unknown>[]>(localStorage.getItem("bmiRecords"), []);
  const legacyAid = safeParse<Record<string, unknown>[]>(localStorage.getItem("reports"), []);

  const records: DailyRecord[] = legacyHealth
    .filter((r) => typeof r.date === "string")
    .map((r) => ({
      date: r.date as string,
      restingHr: r.heartRate,
      steps: r.steps,
      waterMl: r.waterIntake,
      environment: { source: "manual" },
    }));

  const bmi: BmiRecord[] = legacyBmi.map((r, i) => ({
    id: `legacy-bmi-${i}`,
    date: String(r["date"] ?? r["dateTime"] ?? new Date().toISOString()),
    age: Number(r["age"]) || undefined,
    heightCm: Number(r["height"]) || 0,
    weightKg: Number(r["weight"]) || 0,
    bmi: Number(r["bmi"]) || 0,
    status: String(r["status"] ?? "—"),
  }));

  const aid: AidReport[] = legacyAid.map((r, i) => ({
    id: `legacy-aid-${i}`,
    date: String(r["time"] ?? r["date"] ?? new Date().toISOString()),
    type: String(r["type"] ?? "Other"),
    location: String(r["location"] ?? "—"),
    description: String(r["description"] ?? ""),
  }));

  return { records, bmi, aid };
}

export function loadDataset(): EcoDataset {
  if (typeof window === "undefined") return emptyDataset;
  const stored = localStorage.getItem(KEY);
  if (stored) return safeParse<EcoDataset>(stored, emptyDataset);
  const migrated = migrateLegacy();
  saveDataset(migrated);
  return migrated;
}

export function saveDataset(dataset: EcoDataset) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(dataset));
}

export function loadDemoState(): { active: boolean; stage: string } | null {
  if (typeof window === "undefined") return null;
  return safeParse<{ active: boolean; stage: string } | null>(localStorage.getItem(DEMO_KEY), null);
}

export function saveDemoState(state: { active: boolean; stage: string }) {
  if (typeof window === "undefined") return;
  localStorage.setItem(DEMO_KEY, JSON.stringify(state));
}

/** Every key this device stores for Aurollis health data. */
const DEVICE_DATA_KEYS = [
  KEY,
  DEMO_KEY,
  "healthData",
  "bmiRecords",
  "reports",
  "ecovitals:trustedContact",
  ...HEALTH_LOCAL_KEYS,
] as const;

/** Removes health data and emergency contact saved in this browser. */
export function purgeLocalData() {
  if (typeof window === "undefined") return;
  for (const key of DEVICE_DATA_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage may be blocked; nothing else to clean up in that case.
    }
  }
}
