import type { PatternResult } from "./patterns";
import type { MetricKey } from "./types";

export interface ActionPlan {
  now: string[];
  today: string[];
  monitor: string[];
  seekHelp: string[];
  disclaimer: string;
}

const NOW: Record<MetricKey, string> = {
  sleepHours:
    "Plan an earlier wind-down tonight and avoid screens for the 30 minutes before bed.",
  steps: "Take a short, gentle walk if you feel up to it — no need to push hard.",
  waterMl: "Drink a glass of water now and keep one within reach.",
  restingHr: "Sit down, rest for a few minutes, then re-measure while calm.",
};

const TODAY: Record<MetricKey, string> = {
  sleepHours: "Notice daytime tiredness, focus dips, and what shortened your sleep.",
  steps: "Notice whether lower activity is by choice, schedule, or low energy.",
  waterMl: "Keep an eye on thirst, dry mouth, and headaches.",
  restingHr: "Notice caffeine, stress, heat, illness symptoms, or poor sleep.",
};

const MONITOR: Record<MetricKey, string> = {
  sleepHours: "Log sleep for the next 3 nights and watch it return toward your range.",
  steps: "Track daily steps and compare with your personal baseline, not a global goal.",
  waterMl: "Track hydration daily until it is back inside your usual range.",
  restingHr: "Measure resting heart rate at the same time each morning.",
};

export function buildActionPlan(pattern: PatternResult): ActionPlan {
  const disclaimer =
    "This pattern can have many possible explanations. It does not indicate a diagnosis.";

  if (pattern.status === "insufficient") {
    return {
      now: ["Add today's sleep, activity, hydration and resting heart rate."],
      today: ["Log measurements at roughly the same time each day."],
      monitor: [
        "EcoVitals needs about a week of history before a personal baseline is meaningful.",
      ],
      seekHelp: [
        "If you feel unwell right now, speak with a healthcare professional or a trusted adult regardless of what this app shows.",
      ],
      disclaimer,
    };
  }

  if (pattern.status === "normal") {
    return {
      now: ["Nothing to change — your signals sit inside your own typical range."],
      today: ["Keep your usual routine and log measurements as normal."],
      monitor: [
        "EcoVitals keeps comparing each new day against your personal baseline and will flag a change.",
      ],
      seekHelp: [
        "If you notice symptoms that this app does not measure, still consider speaking with a healthcare professional.",
      ],
      disclaimer,
    };
  }

  const keys = pattern.drivers.map((d) => d.key);
  const pick = (map: Record<MetricKey, string>) =>
    keys.map((k) => map[k]).slice(0, 3);

  const seekHelp = [
    "Consider speaking with a healthcare professional or a trusted adult if this pattern persists for more than a few days or worries you.",
    "Seek help sooner if you also have symptoms such as fever, chest pain, breathlessness, fainting, or severe pain.",
  ];
  if (pattern.status === "important") {
    seekHelp.unshift(
      `This change has lasted about ${pattern.durationDays} day${pattern.durationDays === 1 ? "" : "s"} — a good reason to mention it to someone you trust.`,
    );
  }

  return {
    now: pick(NOW),
    today: pick(TODAY),
    monitor: pick(MONITOR),
    seekHelp,
    disclaimer,
  };
}