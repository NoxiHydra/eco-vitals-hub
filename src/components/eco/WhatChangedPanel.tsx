import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";

import { AnimatedNumber } from "./AnimatedNumber";
import type { MetricChange } from "@/lib/eco/patterns";
import { METRICS } from "@/lib/eco/types";

const ARROWS: Record<string, string> = {
  significant: "↓↓↓",
  mild: "↓↓",
  normal: "·",
};

function arrowGlyph(change: MetricChange) {
  const up = change.direction === "up";
  const n = change.level === "significant" ? 3 : change.level === "mild" ? 2 : 1;
  if (change.direction === "flat") return "·";
  return (up ? "↑" : "↓").repeat(n);
}

export function WhatChangedPanel({ changes }: { changes: MetricChange[] }) {
  if (changes.length === 0) {
    return (
      <section className="glass-panel p-6">
        <p className="relative text-muted-foreground">
          Nothing to compare yet — log a few days of measurements or start Demo Mode.
        </p>
      </section>
    );
  }

  return (
    <section className="glass-panel eco-rise p-6 sm:p-7" aria-label="What changed">
      <div className="relative">
        <h2 className="font-display text-2xl font-medium tracking-tight">What changed?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your personal baseline compared with your most recent window.
        </p>

        <ul className="mt-5 space-y-3">
          {changes.map((c) => {
            const meta = METRICS[c.key];
            const m = c.baselineDetail;
            const dev = m.deviationPct;
            const up = dev >= 0;
            const Icon = Math.abs(dev) < 1 ? ArrowRight : up ? ArrowUp : ArrowDown;
            const tone =
              c.level === "significant"
                ? "text-status-important"
                : c.level === "mild"
                  ? "text-status-change"
                  : "text-muted-foreground";
            const fmt = (v: number) =>
              meta.decimals === 0 ? Math.round(v).toLocaleString() : v.toFixed(meta.decimals);
            return (
              <li
                key={c.key}
                className="glass-tile grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:flex sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-display font-bold">{meta.label}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {fmt(m.baseline)} →{" "}
                    <span className="font-semibold text-foreground">{fmt(m.recent)}</span>{" "}
                    {meta.unit}
                  </p>
                </div>
                <div className={`flex shrink-0 items-center gap-2 font-bold tabular-nums ${tone}`}>
                  <span aria-hidden className="text-sm tracking-tighter">
                    {arrowGlyph(c)}
                  </span>
                  <Icon className="size-4" aria-hidden />
                  <span>
                    <AnimatedNumber value={Math.abs(dev)} decimals={0} />%
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">
          Arrows show the size of the move away from your own range, not severity of illness.
        </p>
      </div>
    </section>
  );
}

export { ARROWS };
