import type { PatternResult } from "./patterns";

/**
 * Pattern Stability: how closely the recent window matches the personal
 * baseline. NOT a health score and NOT a medical measure — it is the inverse
 * of the combined deviation signal, clamped for display.
 */
export function patternStability(pattern: PatternResult): {
  value: number;
  label: string;
  note: string;
} {
  if (pattern.status === "insufficient") {
    return {
      value: 0,
      label: "Learning",
      note: "EcoVitals needs a little more history before it can measure stability.",
    };
  }
  const value = Math.max(6, Math.min(100, 100 - pattern.strength));
  const label =
    value >= 85
      ? "Closely matching"
      : value >= 65
        ? "Mostly matching"
        : value >= 40
          ? "Drifting"
          : "Clearly different";
  const note =
    value >= 85
      ? "Your recent measurements closely match your normal pattern."
      : value >= 65
        ? "Most measurements match your normal pattern, with small differences."
        : value >= 40
          ? "Several measurements are drifting away from your normal pattern."
          : "Your recent measurements differ clearly from your normal pattern.";
  return { value, label, note };
}
