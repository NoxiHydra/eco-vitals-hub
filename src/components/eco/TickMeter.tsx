import { cn } from "@/lib/utils";

const TONE_CLASS = {
  default: "",
  important: "tick-meter-important",
  change: "tick-meter-change",
  normal: "tick-meter-normal",
} as const;

export type TickTone = keyof typeof TONE_CLASS;

/**
 * Hairline tick meter for 0–1 magnitudes (signal strength, contribution).
 * Stands in for a boxed progress bar so inner pages keep the dashboard's
 * telemetry vocabulary.
 */
export function TickMeter({
  value,
  ticks = 32,
  tone = "default",
  label,
  className,
}: {
  value: number;
  ticks?: number;
  tone?: TickTone;
  label: string;
  className?: string;
}) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const lit = Math.round(clamped * ticks);

  return (
    <span role="img" aria-label={label} className={cn("tick-meter", TONE_CLASS[tone], className)}>
      {Array.from({ length: ticks }, (_, i) => (
        <span key={i} data-lit={i < lit ? "true" : "false"} aria-hidden />
      ))}
    </span>
  );
}
