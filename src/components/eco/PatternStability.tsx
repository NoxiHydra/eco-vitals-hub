import { useEffect, useState } from "react";

import { DottedNumber } from "./DottedNumber";
import { statusStyles } from "./status";
import type { PatternResult } from "@/lib/eco/patterns";
import { patternStability } from "@/lib/eco/stability";

const SIZE = 208;
const STROKE = 2;
const R = (SIZE - STROKE) / 2 - 10;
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
      <p className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
        Pattern stability
      </p>
      <div className="relative mt-4" style={{ width: SIZE, height: SIZE }}>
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
            stroke="color-mix(in oklab, var(--foreground) 12%, transparent)"
            strokeWidth={STROKE}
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
              filter: `drop-shadow(0 0 8px ${stroke})`,
            }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div>
            <p className="flex items-start justify-center gap-1 text-foreground">
              <DottedNumber
                value={String(Math.round(value))}
                size={44}
                label={`Pattern stability ${value} percent`}
              />
              <span className="mt-0.5 text-sm text-muted-foreground">%</span>
            </p>
            <p className={`mt-2 text-[11px] font-medium uppercase tracking-[0.16em] ${s.text}`}>
              {label}
            </p>
          </div>
        </div>
      </div>
      <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">{note}</p>
      <p className="mt-2 max-w-xs text-[0.7rem] leading-relaxed text-muted-foreground/80">
        A similarity measure against your own history — not a health score or diagnosis.
      </p>
    </div>
  );
}
