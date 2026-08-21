import type { DailyRecord, EcoDataset } from "./types";

export type DemoStage = "baseline" | "deviation" | "recovery";

export const DEMO_STAGES: {
  id: DemoStage;
  label: string;
  description: string;
}[] = [
  {
    id: "baseline",
    label: "1 · Stable baseline",
    description: "Six weeks of consistent data. EcoVitals has learned what is normal.",
  },
  {
    id: "deviation",
    label: "2 · Unusual pattern",
    description:
      "Sleep, activity and hydration fall while resting heart rate rises for several days.",
  },
  {
    id: "recovery",
    label: "3 · Returning to baseline",
    description: "Recent days move back toward the personal baseline.",
  },
];

/** Deterministic PRNG so the demo is identical on every load and every device. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDate(daysAgo: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

const TOTAL_DAYS = 42;

/**
 * Builds a realistic simulated history for competition demos.
 * `baseline` keeps every day inside the personal range; `deviation` bends the
 * last 5 days adversely; `recovery` bends days 4-8 ago and returns the last 3.
 */
export function buildDemoRecords(stage: DemoStage): DailyRecord[] {
  const rand = mulberry32(20260816);
  const records: DailyRecord[] = [];

  for (let i = TOTAL_DAYS - 1; i >= 0; i--) {
    const jitter = () => rand() - 0.5;
    let sleep = 7.4 + jitter() * 0.7;
    let steps = 7800 + jitter() * 1300;
    let water = 2400 + jitter() * 320;
    let hr = 72 + jitter() * 3;

    const dayIndex = i; // 0 = today
    const applyShift = (intensity: number) => {
      sleep -= 2.3 * intensity;
      steps -= 3600 * intensity;
      water -= 620 * intensity;
      hr += 7 * intensity;
    };

    if (stage === "deviation" && dayIndex <= 4) {
      applyShift(0.55 + (4 - dayIndex) * 0.12);
    }
    if (stage === "recovery") {
      if (dayIndex >= 3 && dayIndex <= 7) applyShift(0.8);
      else if (dayIndex === 2) applyShift(0.4);
      else if (dayIndex === 1) applyShift(0.18);
    }

    records.push({
      date: isoDate(i),
      sleepHours: Math.round(Math.max(3, sleep) * 10) / 10,
      steps: Math.round(Math.max(600, steps)),
      waterMl: Math.round(Math.max(500, water)),
      restingHr: Math.round(Math.max(50, hr)),
      environment: {
        temperatureC: Math.round((23 + jitter() * 3) * 10) / 10,
        humidity: Math.round(52 + jitter() * 10),
        source: "simulated",
      },
      simulated: true,
    });
  }

  return records;
}

export function buildDemoDataset(stage: DemoStage): EcoDataset {
  return {
    records: buildDemoRecords(stage),
    bmi: [
      {
        id: "demo-bmi-1",
        date: isoDate(30),
        age: 17,
        heightCm: 172,
        weightKg: 64,
        bmi: 21.6,
        status: "Normal weight",
      },
      {
        id: "demo-bmi-2",
        date: isoDate(5),
        age: 17,
        heightCm: 172,
        weightKg: 63.2,
        bmi: 21.4,
        status: "Normal weight",
      },
    ],
    aid: [
      {
        id: "demo-aid-1",
        date: isoDate(12),
        type: "Injury",
        location: "School sports ground",
        description: "Simulated report: minor ankle sprain during practice.",
      },
    ],
  };
}
