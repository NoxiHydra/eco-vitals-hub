import { useEffect, useState } from "react";

import { AnimatedNumber } from "./AnimatedNumber";
import { statusStyles } from "./status";
import type { PatternResult } from "@/lib/eco/patterns";
import { patternStability } from "@/lib/eco/stability";

const SIZE = 208;
const STROKE = 14;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/**
 * Radial "Pattern Stability" centrepiece. Represents how closely recent
 * measurements match the user's own historical pattern — not a health score.
 */
export function PatternStability({ pattern }: { pattern: PatternResult }) {
  const { value, label, note } = patternStability(pattern);
  const s = statusStyles[pattern.status];
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const offset = C - (C * (mounted ? value : 0)) / 100;
  const stroke =
    pattern.status === "important"
      ? "var(--color-status-important)"
      : pattern.status === "change"
        ? "var(--color-status-change)"
        : pattern.status === "normal"
          ? "var(--color-status-normal)"
          : "var(--color-muted-foreground)";

  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">
        Pattern stability
      </p>
      <div className="relative mt-3" style={{ width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="-rotate-90"
          role="img"
          aria-label={`Pattern stability ${value} percent`}
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="var(--color-muted)"
            strokeWidth={STROKE}
            opacity={0.6}
          />
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke={stroke}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={offset}
            style={{
              transition: "stroke-dashoffset 1.5s cubic-bezier(0.22,1,0.36,1), stroke 0.5s",
            }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div>
            <p className="font-display text-5xl font-bold tabular-nums">
              <AnimatedNumber value={value} />
              <span className="text-2xl align-top">%</span>
            </p>
            <p className={`mt-1 text-xs font-bold uppercase tracking-wide ${s.text}`}>
              {label}
            </p>
          </div>
        </div>
      </div>
      <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
        {note}
      </p>
      <p className="mt-2 max-w-xs text-[0.7rem] leading-relaxed text-muted-foreground/80">
        A similarity measure against your own history — not a health score or
        diagnosis.
      </p>
    </div>
  );
}
