import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";

import { cn } from "@/lib/utils";

export interface WavePoint {
  label: string;
  value: number;
}

const BASE_FRACTIONS = [0, 1 / 3, 2 / 3, 1];

/** Linearly densifies a daily series so the waveform reads as a continuous pulse. */
function densify(values: number[], tickCount: number) {
  if (values.length === 0) return [];
  if (values.length === 1) return [values[0] ?? 0];
  const out: number[] = [];
  for (let i = 0; i < tickCount; i++) {
    const f = (i / (tickCount - 1)) * (values.length - 1);
    const lo = Math.floor(f);
    const hi = Math.min(values.length - 1, lo + 1);
    const a = values[lo] ?? 0;
    const b = values[hi] ?? a;
    const t = f - lo;
    out.push(a + (b - a) * t);
  }
  return out;
}

function formatReading(value: number, unit?: string) {
  const text = Number.isInteger(value) ? value.toLocaleString() : value.toFixed(1);
  return unit ? `${text} ${unit}` : text;
}

/**
 * Ultra-thin white hairline tick waveform centred on a dashed baseline. The
 * active reading carries a soft glowing circular focus indicator. Every
 * variant can be scrubbed by pointer or keyboard; non-compact variants also
 * label the timeline.
 */
export function HairlineWaveform({
  points,
  height = 188,
  unit,
  compact = false,
  label,
  onActiveChange,
  className,
}: {
  points: WavePoint[];
  height?: number | undefined;
  unit?: string | undefined;
  compact?: boolean | undefined;
  label?: string | undefined;
  onActiveChange?: ((reading: WavePoint) => void) | undefined;
  className?: string | undefined;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [ratio, setRatio] = useState(1);
  const filterId = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0;
      if (next > 0) setWidth(Math.round(next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const padX = compact ? 0 : 26;
  const plotWidth = Math.max(1, width - padX * 2);
  const tickCount = Math.max(compact ? 14 : 28, Math.floor(plotWidth / (compact ? 4 : 7)));
  const baseline = Math.round(height * (compact ? 0.52 : 0.56));
  const maxHalf = height * (compact ? 0.36 : 0.42);

  const values = useMemo(() => points.map((point) => point.value), [points]);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = max - min;

  const ticks = useMemo(() => {
    const xAt = (i: number) =>
      Math.round((padX + (i / Math.max(1, tickCount - 1)) * plotWidth) * 2) / 2;

    if (values.length === 0) {
      return Array.from({ length: tickCount }, (_, i) => {
        const x = xAt(i);
        return { x, y1: baseline - 2, y2: baseline + 2, ghost: true };
      });
    }

    if (values.length === 1) {
      return Array.from({ length: tickCount }, (_, i) => {
        const x = xAt(i);
        const half = i === tickCount - 1 ? maxHalf * 0.72 : 2;
        return { x, y1: baseline - half, y2: baseline + half, ghost: false };
      });
    }

    return densify(values, tickCount).map((v, i) => {
      const norm = span === 0 ? 0.55 : (v - min) / span;
      const energy = Math.pow(norm, 1.35);
      const half = 2.5 + energy * (maxHalf - 2.5);
      return { x: xAt(i), y1: baseline - half, y2: baseline + half, ghost: false };
    });
  }, [baseline, maxHalf, padX, plotWidth, span, tickCount, values, min]);

  const hasData = points.length > 0;
  const activeTick = Math.round(ratio * (ticks.length - 1));
  const activeX = ticks[activeTick]?.x ?? padX + ratio * plotWidth;
  const ringRadius = compact ? 10 : 18;

  const pointIndexAt = (value: number) => {
    if (points.length <= 1) return 0;
    return Math.round(Math.min(1, Math.max(0, value)) * (points.length - 1));
  };

  const commitRatio = (next: number) => {
    const clamped = Math.min(1, Math.max(0, next));
    setRatio(clamped);
    const point = points[pointIndexAt(clamped)];
    if (point) onActiveChange?.(point);
  };

  const handlePointer = (event: PointerEvent<SVGSVGElement>) => {
    if (!hasData) return;
    const rect = event.currentTarget.getBoundingClientRect();
    commitRatio((event.clientX - rect.left - padX) / plotWidth);
  };

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!hasData) return;
    handlePointer(event);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Capture is best-effort — some browsers reject it for pointers they no longer track.
    }
  };

  const handlePointerEnd = (event: PointerEvent<SVGSVGElement>) => {
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const activePoint = hasData ? points[pointIndexAt(ratio)] : null;

  return (
    <div
      ref={wrapRef}
      className={cn("wave-form relative w-full select-none", className)}
      style={{ height: compact ? height : height + 24 }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={cn("block touch-pan-y overflow-visible", hasData && "cursor-ew-resize")}
        aria-hidden="true"
        onPointerMove={handlePointer}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <defs>
          <filter id={filterId} x="-300%" y="-300%" width="700%" height="700%">
            <feGaussianBlur stdDeviation={compact ? 2 : 3} />
          </filter>
        </defs>

        {!compact ? (
          <line
            x1={padX}
            x2={width - padX}
            y1={baseline + 0.5}
            y2={baseline + 0.5}
            stroke="rgba(var(--wave-ink), 0.2)"
            strokeWidth={1}
            strokeDasharray="1 6"
            strokeLinecap="round"
          />
        ) : null}

        {ticks.map((tick, i) => {
          const isActive = hasData && i === activeTick;
          return (
            <line
              key={i}
              x1={tick.x}
              x2={tick.x}
              y1={tick.y1}
              y2={tick.y2}
              stroke={
                tick.ghost
                  ? "rgba(var(--wave-ink), 0.26)"
                  : isActive
                    ? "rgba(var(--wave-ink), 0.98)"
                    : "rgba(var(--wave-ink), 0.58)"
              }
              strokeWidth={1}
              strokeLinecap="round"
            />
          );
        })}

        {hasData ? (
          <g
            style={{
              transform: `translate(${activeX}px, ${baseline}px)`,
              transition: "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <circle
              r={ringRadius}
              fill="none"
              stroke="rgba(var(--wave-ink), 0.32)"
              strokeWidth={compact ? 2 : 3}
              filter={`url(#${filterId})`}
            />
            <circle
              r={ringRadius}
              fill="none"
              stroke="rgba(var(--wave-ink), 0.58)"
              strokeWidth={1}
            />
            <circle r={compact ? 1.2 : 1.6} fill="rgb(var(--wave-ink))" />
          </g>
        ) : null}
      </svg>

      {!compact && hasData ? (
        <>
          <div className="relative h-5" aria-hidden="true">
            {" "}
            {BASE_FRACTIONS.map((fraction) => {
              const point = points[pointIndexAt(fraction)];
              const isActive = Math.abs(fraction - ratio) <= 0.085;
              const edge = fraction === 0 ? "left" : fraction === 1 ? "right" : "center";
              return (
                <span
                  key={fraction}
                  className="wave-label"
                  data-active={isActive}
                  style={{
                    left: padX + fraction * plotWidth,
                    transform: `translateX(${edge === "left" ? "0" : edge === "right" ? "-100%" : "-50%"})`,
                  }}
                >
                  {point?.label}
                </span>
              );
            })}
            {BASE_FRACTIONS.every((fraction) => Math.abs(fraction - ratio) > 0.085) ? (
              <span
                className="wave-label"
                data-active="true"
                style={{ left: activeX, transform: "translateX(-50%)" }}
              >
                {activePoint?.label}
              </span>
            ) : null}
          </div>
        </>
      ) : null}

      {hasData ? (
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(ratio * 100)}
          onChange={(event) => commitRatio(Number(event.target.value) / 100)}
          aria-label={label ?? "Scrub through readings"}
          aria-valuetext={
            activePoint
              ? `${activePoint.label}: ${formatReading(activePoint.value, unit)}`
              : "No readings"
          }
          className="sr-only"
        />
      ) : null}
    </div>
  );
}
