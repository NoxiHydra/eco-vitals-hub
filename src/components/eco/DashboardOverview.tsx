import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Brain,
  CalendarClock,
  Droplets,
  Footprints,
  HeartPulse,
  Moon,
  Plus,
  ShieldPlus,
  Sparkles,
  Thermometer,
} from "lucide-react";
import { useState } from "react";

import { DottedNumber } from "@/components/eco/DottedNumber";
import { HairlineWaveform, type WavePoint } from "@/components/eco/HairlineWaveform";
import type { PatternResult } from "@/lib/eco/patterns";
import { useEco } from "@/lib/eco/provider";
import { METRICS, type DailyRecord, type MetricKey } from "@/lib/eco/types";

const WAVE_METRICS: MetricKey[] = ["restingHr", "sleepHours", "waterMl", "steps"];

const WAVE_TAB_LABEL: Record<MetricKey, string> = {
  restingHr: "Heart rate",
  sleepHours: "Sleep",
  waterMl: "Hydration",
  steps: "Activity",
};

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function readingText(key: MetricKey, value: number | undefined) {
  if (value === undefined || Number.isNaN(value)) return "—";
  const meta = METRICS[key];
  return meta.decimals === 0 ? Math.round(value).toLocaleString() : value.toFixed(meta.decimals);
}

function seriesFor(records: DailyRecord[], key: MetricKey, limit = 30): WavePoint[] {
  return records
    .filter((record) => typeof record[key] === "number")
    .slice(-limit)
    .map((record) => ({
      label: shortDate(record.date),
      value: record[key] as number,
    }));
}

export function DashboardOverview() {
  const { records, pattern, dataset, demoMode } = useEco();
  const [metric, setMetric] = useState<MetricKey>("restingHr");
  const [activeReading, setActiveReading] = useState<WavePoint | null>(null);

  const latest = (key: MetricKey) =>
    [...records].reverse().find((record) => typeof record[key] === "number");
  const heart = latest("restingHr");
  const sleep = latest("sleepHours");
  const activity = latest("steps");
  const water = latest("waterMl");
  const temperature = [...records]
    .reverse()
    .find((record) => record.environment?.temperatureC != null);

  const wavePoints = seriesFor(records, metric);
  const selectedReading =
    activeReading && wavePoints.some((point) => point.label === activeReading.label)
      ? activeReading
      : null;
  const shown = wavePoints.length
    ? (selectedReading ?? wavePoints[wavePoints.length - 1] ?? null)
    : null;
  const typical = baselineRange(pattern, metric);

  const heartSeries = seriesFor(records, "restingHr", 18);
  const sleepSeries = seriesFor(records, "sleepHours", 18);
  const activitySeries = seriesFor(records, "steps", 18);

  const trendFor = (key: MetricKey): "up" | "down" | undefined => {
    const change = pattern.changes.find((item) => item.key === key);
    if (!change || change.level === "normal" || change.direction === "flat") return undefined;
    return change.direction;
  };

  const temperatureC = temperature?.environment?.temperatureC;

  return (
    <div className="dashboard-overview flex flex-col gap-5 sm:gap-6">
      {demoMode && (
        <p className="dashboard-demo-note">Demo mode · all measurements below are simulated</p>
      )}

      <section className="dashboard-wave" aria-label="Reading waveform">
        <div className="dashboard-wave-head">
          <div
            className="dashboard-wave-tabs"
            role="group"
            aria-label="Reading shown in the waveform"
          >
            {WAVE_METRICS.map((key) => (
              <button
                key={key}
                type="button"
                className="wave-tab"
                aria-pressed={metric === key}
                onClick={() => {
                  setMetric(key);
                  setActiveReading(null);
                }}
              >
                {WAVE_TAB_LABEL[key]}
              </button>
            ))}
          </div>

          <div className="dashboard-wave-readout">
            <div className="text-right">
              <p className="flex items-end justify-end gap-1.5">
                <DottedNumber
                  value={shown ? readingText(metric, shown.value) : "—"}
                  size={24}
                  label={
                    shown
                      ? `${METRICS[metric].label} ${readingText(metric, shown.value)} ${METRICS[metric].unit}`
                      : `No ${METRICS[metric].label.toLowerCase()} reading`
                  }
                />
                <span className="mb-0.5 text-xs font-normal text-muted-foreground">
                  {METRICS[metric].unit}
                </span>
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {shown ? shown.label : "No readings yet"}
                {typical ? ` · typical ${typical}` : ""}
              </p>
            </div>
            <Link to="/vitals" className="wave-link">
              All vitals <span aria-hidden>→</span>
            </Link>
          </div>
        </div>

        <div className="dashboard-wave-canvas">
          {wavePoints.length > 0 ? (
            <HairlineWaveform
              key={metric}
              points={wavePoints}
              unit={METRICS[metric].unit}
              height={188}
              label={`Scrub ${METRICS[metric].label} readings`}
              onActiveChange={setActiveReading}
            />
          ) : (
            <>
              <HairlineWaveform points={[]} height={188} />
              <div className="dashboard-wave-empty">
                <p>Your {METRICS[metric].label.toLowerCase()} trend starts here.</p>
                <Link to="/vitals" className="wave-link">
                  Log a measurement <span aria-hidden>→</span>
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      <div className="dashboard-mesh-grid">
        <section
          className="mesh-card mesh-rose dashboard-card rounded-[32px]"
          aria-label="Heart rate"
        >
          <span className="mesh-icon">
            <HeartPulse size={16} aria-hidden />
          </span>
          <h2 className="mesh-label">Heart rate</h2>
          <p className="mesh-value">
            <DottedNumber
              value={readingText("restingHr", heart?.restingHr)}
              size={44}
              trend={trendFor("restingHr")}
              label={`Resting heart rate ${readingText("restingHr", heart?.restingHr)} BPM`}
            />
            <span className="mesh-unit">BPM</span>
          </p>
          <div className="mesh-wave">
            <HairlineWaveform points={heartSeries} compact height={48} />
          </div>
          <p className="mesh-foot">
            {heart ? `Logged ${shortDate(heart.date)}` : "No reading logged yet"}
          </p>
        </section>

        <section
          className="mesh-card mesh-twilight dashboard-card rounded-[32px]"
          aria-label="Sleep and recovery"
        >
          <span className="mesh-icon">
            <Moon size={16} aria-hidden />
          </span>
          <h2 className="mesh-label">Sleep &amp; recovery</h2>
          <p className="mesh-value">
            <DottedNumber
              value={readingText("sleepHours", sleep?.sleepHours)}
              size={44}
              trend={trendFor("sleepHours")}
              label={`Sleep ${readingText("sleepHours", sleep?.sleepHours)} hours`}
            />
            <span className="mesh-unit">h</span>
          </p>
          <div className="mesh-wave">
            <HairlineWaveform points={sleepSeries} compact height={48} />
          </div>
          <p className="mesh-foot">
            {sleep
              ? `Last logged ${shortDate(sleep.date)}`
              : "Your sleep history starts with a log."}
          </p>
        </section>

        <div className="dashboard-frost-stack">
          <section
            className="mesh-card mesh-frost dashboard-frost-tile rounded-[32px]"
            aria-label="Room temperature"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="frost-label">
                <Thermometer size={15} aria-hidden /> Room temp
              </h2>
              <span className="frost-date">
                {temperature ? shortDate(temperature.date) : "No reading"}
              </span>
            </div>
            <div className="mt-4 flex items-end gap-1.5">
              <DottedNumber
                value={temperatureC != null ? temperatureC.toFixed(1) : "—"}
                size={28}
                label={
                  temperatureC != null
                    ? `Room temperature ${temperatureC.toFixed(1)} degrees Celsius`
                    : "No room temperature reading"
                }
              />
              <span className="mb-0.5 text-xs text-muted-foreground">°C</span>
            </div>
          </section>

          <section
            className="mesh-card mesh-frost dashboard-frost-tile rounded-[32px]"
            aria-label="Hydration"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="frost-label">
                <Droplets size={15} aria-hidden /> Hydration
              </h2>
              <span className="frost-date">{water ? shortDate(water.date) : "No reading"}</span>
            </div>
            <div className="mt-4 flex items-end gap-1.5">
              <DottedNumber
                value={readingText("waterMl", water?.waterMl)}
                size={28}
                label={`Hydration ${readingText("waterMl", water?.waterMl)} millilitres`}
              />
              <span className="mb-0.5 text-xs text-muted-foreground">ml</span>
            </div>
          </section>
        </div>
      </div>

      <div className="dashboard-duo">
        <section
          className="mesh-card mesh-ember dashboard-activity rounded-[32px]"
          aria-label="Activity"
        >
          <div className="flex items-center gap-2.5">
            <span className="mesh-icon">
              <Footprints size={16} aria-hidden />
            </span>
            <h2 className="mesh-label">Activity</h2>
          </div>
          <p className="mesh-value">
            <DottedNumber
              value={readingText("steps", activity?.steps)}
              size={40}
              trend={trendFor("steps")}
              label={`Activity ${readingText("steps", activity?.steps)} steps`}
            />
            <span className="mesh-unit">steps</span>
          </p>
          <p className="mesh-foot">
            {activity
              ? `Last logged ${shortDate(activity.date)}`
              : "Log your steps to see your activity"}
          </p>
          <div className="mesh-wave">
            <HairlineWaveform points={activitySeries} compact height={50} />
          </div>
          <div className="activity-dock">
            <Link to="/vitals" className="activity-dock-item">
              <HeartPulse size={15} aria-hidden /> Vitals
            </Link>
            <Link to="/timeline" className="activity-dock-item">
              <CalendarClock size={15} aria-hidden /> Timeline
            </Link>
            <Link to="/insights" className="activity-dock-item">
              <Brain size={15} aria-hidden /> Insights
            </Link>
            <Link to="/vitals" aria-label="Log activity" className="activity-dock-orb">
              <Plus size={18} aria-hidden />
            </Link>
          </div>
        </section>

        <section
          className="mesh-card mesh-frost dashboard-pattern rounded-[32px]"
          aria-label="Your pattern"
        >
          <div className="flex items-center gap-2.5">
            <span className="frost-icon">
              <Activity size={15} aria-hidden />
            </span>
            <h2 className="frost-label">Your pattern</h2>
          </div>
          <p className="mt-5 font-display text-[1.35rem] font-medium leading-snug tracking-tight text-foreground">
            {pattern.headline}
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            Based on your personal baseline · {pattern.strengthLabel.toLowerCase()} signal
          </p>
          <Link to="/insights" className="text-link mt-auto pt-6">
            See insights <ArrowRight size={15} aria-hidden />
          </Link>
        </section>
      </div>

      <section
        className="mesh-card mesh-frost dashboard-context rounded-[32px]"
        aria-label="Your health, in context"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2.5">
              <span className="frost-icon">
                <Sparkles size={15} aria-hidden />
              </span>
              <h2 className="frost-label">Your health, in context</h2>
            </div>
            <p className="mt-4 font-display text-2xl font-medium leading-tight tracking-tight sm:text-[1.75rem]">
              A clearer picture of you.
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              {pattern.summary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link to="/insights" className="text-link">
              Explore insights <ArrowRight size={15} aria-hidden />
            </Link>
            <Link to="/smart-aid" className="text-link">
              <ShieldPlus size={15} aria-hidden /> Smart Aid
              {dataset.aid.length > 0
                ? ` · ${dataset.aid.length} report${dataset.aid.length === 1 ? "" : "s"}`
                : ""}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function baselineRange(pattern: PatternResult, key: MetricKey) {
  const change = pattern.changes.find((item) => item.key === key);
  if (!change) return null;
  const meta = METRICS[key];
  const fmt = (value: number) =>
    meta.decimals === 0 ? Math.round(value).toLocaleString() : value.toFixed(meta.decimals);
  return `${fmt(change.baselineDetail.low)}–${fmt(change.baselineDetail.high)} ${meta.unit}`;
}
