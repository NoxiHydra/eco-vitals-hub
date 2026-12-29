/**
 * EcoVitals data layer types.
 *
 * A `DailyRecord` is the single unit of truth for the whole app: baseline
 * calculations, pattern detection, timeline and AI context all read from it.
 * Future physical sensors write into `environment` — no other layer changes.
 */

export type MetricKey = "sleepHours" | "steps" | "waterMl" | "restingHr";

export interface EnvironmentReading {
  /** Ambient temperature in °C (future sensor input). */
  temperatureC?: number | undefined;
  /** Relative humidity in % (future sensor input). */
  humidity?: number | undefined;
  /** Air quality index (future sensor input). */
  aqi?: number | undefined;
  /** Where the reading came from. */
  source?: "manual" | "sensor" | "simulated" | undefined;
}

export interface DailyRecord {
  /** ISO date, YYYY-MM-DD. Unique per record. */
  date: string;
  sleepHours?: number | undefined;
  steps?: number | undefined;
  waterMl?: number | undefined;
  restingHr?: number | undefined;
  environment?: EnvironmentReading | undefined;
  /** Marks records produced by Demo Mode so the UI can label them. */
  simulated?: boolean | undefined;
}

export interface BmiRecord {
  id: string;
  date: string;
  age?: number | undefined;
  heightCm: number;
  weightKg: number;
  bmi: number;
  status: string;
}

export interface AidReport {
  id: string;
  date: string;
  type: string;
  location: string;
  description: string;
}

export interface EcoDataset {
  records: DailyRecord[];
  bmi: BmiRecord[];
  aid: AidReport[];
}

export const METRICS: Record<
  MetricKey,
  {
    key: MetricKey;
    label: string;
    unit: string;
    /** Which direction of change is considered a potential concern. */
    adverseDirection: "down" | "up";
    /** Decimal places used when displaying values. */
    decimals: number;
    /** Minimum spread used so tiny variation does not create huge z-scores. */
    minSpread: number;
  }
> = {
  sleepHours: {
    key: "sleepHours",
    label: "Sleep",
    unit: "h",
    adverseDirection: "down",
    decimals: 1,
    minSpread: 0.4,
  },
  steps: {
    key: "steps",
    label: "Activity",
    unit: "steps",
    adverseDirection: "down",
    decimals: 0,
    minSpread: 600,
  },
  waterMl: {
    key: "waterMl",
    label: "Hydration",
    unit: "ml",
    adverseDirection: "down",
    decimals: 0,
    minSpread: 180,
  },
  restingHr: {
    key: "restingHr",
    label: "Resting heart rate",
    unit: "BPM",
    adverseDirection: "up",
    decimals: 0,
    minSpread: 2,
  },
};

export const METRIC_KEYS = Object.keys(METRICS) as MetricKey[];

/** The bare reading for dot-matrix numerals, without the unit suffix. */
export function formatMetricValue(key: MetricKey, value: number | undefined): string {
  if (value === undefined || Number.isNaN(value)) return "—";
  const meta = METRICS[key];
  return meta.decimals === 0 ? Math.round(value).toLocaleString() : value.toFixed(meta.decimals);
}

export function formatMetric(key: MetricKey, value: number | undefined): string {
  if (value === undefined || Number.isNaN(value)) return "—";
  const meta = METRICS[key];
  return `${formatMetricValue(key, value)} ${meta.unit}`;
}
