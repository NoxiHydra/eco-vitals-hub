export const INTELLIGENCE_TAB_KEYS = [
  "baseline",
  "checkin",
  "recap",
  "symptoms",
  "reports",
  "vault",
  "alerts",
] as const;

export type IntelligenceTab = (typeof INTELLIGENCE_TAB_KEYS)[number];

export function isIntelligenceTab(value: unknown): value is IntelligenceTab {
  return typeof value === "string" && (INTELLIGENCE_TAB_KEYS as readonly string[]).includes(value);
}
