import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Droplets,
  HeartPulse,
  Moon,
  ShieldPlus,
  Sparkles,
} from "lucide-react";

import { lazy, Suspense } from "react";

import { useEco } from "@/lib/eco/provider";
import { formatMetric, type MetricKey } from "@/lib/eco/types";

const MetricTrendChart = lazy(() =>
  import("./MetricTrendChart").then((module) => ({ default: module.MetricTrendChart })),
);

export function DashboardOverview() {
  const { records, baseline, pattern, dataset, demoMode } = useEco();
  const latest = (key: MetricKey) =>
    [...records].reverse().find((record) => typeof record[key] === "number");
  const heart = latest("restingHr");
  const sleep = latest("sleepHours");
  const activity = latest("steps");
  const water = latest("waterMl");
  const temperature = [...records]
    .reverse()
    .find((record) => record.environment?.temperatureC != null);
  const heartHistory = records.filter((record) => typeof record.restingHr === "number").slice(-21);
  const heartValues = heartHistory.map((record) => record.restingHr as number);
  const heartMin = Math.min(...heartValues);
  const heartRange = Math.max(...heartValues) - heartMin || 1;

  return (
    <div className="dashboard-overview flex flex-col gap-4">
      {demoMode && (
        <p className="text-sm font-semibold text-status-change">
          Demo mode · all measurements below are simulated
        </p>
      )}
      <div className="dashboard-top-grid">
        <div className="flex flex-col gap-4">
          <section className="glass-panel dashboard-small-card flex flex-1 flex-col justify-between p-5">
            <div className="flex items-center gap-3">
              <span className="dashboard-icon">
                <HeartPulse size={18} aria-hidden />
              </span>
              <h2 className="font-semibold">Heart rate</h2>
            </div>
            <div className="dashboard-heart-line" aria-hidden>
              {heartHistory.map((record) => (
                <span
                  key={record.date}
                  style={{
                    height: `${25 + (((record.restingHr as number) - heartMin) / heartRange) * 60}%`,
                  }}
                />
              ))}
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight">
                {formatMetric("restingHr", heart?.restingHr)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {heart ? `Logged ${heart.date}` : "No reading logged yet"}
              </p>
            </div>
          </section>
          <section className="glass-panel dashboard-small-card flex flex-1 flex-col justify-between p-5">
            <div className="flex items-center gap-3">
              <span className="dashboard-icon">
                <Activity size={18} aria-hidden />
              </span>
              <h2 className="font-semibold">Your pattern</h2>
            </div>
            <div>
              <p className="text-lg font-semibold">{pattern.headline}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Based on your personal baseline
              </p>
            </div>
            <Link
              to="/insights"
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary"
            >
              See insights <ArrowRight size={15} aria-hidden />
            </Link>
          </section>
        </div>
        <section className="glass-panel dashboard-chart-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="dashboard-icon">
                <Activity size={18} aria-hidden />
              </span>
              <h2 className="text-lg font-semibold">Heart rate over time</h2>
            </div>
            <Link to="/vitals" className="dashboard-pill inline-flex items-center gap-2 text-sm">
              View vitals <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="dashboard-chart mt-5 rounded-2xl p-3 sm:p-4">
            {heart ? (
              <Suspense
                fallback={
                  <div
                    className="flex h-64 items-center justify-center text-sm text-muted-foreground"
                    role="status"
                  >
                    Loading chart…
                  </div>
                }
              >
                <MetricTrendChart records={records} baseline={baseline} metric="restingHr" />
              </Suspense>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center text-center">
                <HeartPulse className="size-7 text-primary" aria-hidden />
                <p className="mt-4 text-sm font-semibold">Your heart rate trend starts here</p>
                <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">
                  Log a resting heart rate to see your measurements over time.
                </p>
                <Link to="/vitals" className="mt-4 text-sm font-semibold text-primary">
                  Log a measurement <span aria-hidden>→</span>
                </Link>
              </div>
            )}
          </div>
        </section>
        <div className="dashboard-side-metrics flex gap-4">
          <section className="glass-panel flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="dashboard-ring dashboard-ring-blue">
              <Activity size={19} aria-hidden />
              <span className="text-sm text-muted-foreground">Room temp</span>
              <strong className="text-base">
                {temperature?.environment?.temperatureC != null
                  ? `${temperature.environment.temperatureC} °C`
                  : "—"}
              </strong>
            </div>
            <p className="text-sm text-muted-foreground">
              {temperature ? `Logged ${temperature.date}` : "No reading yet"}
            </p>
          </section>
          <section className="glass-panel flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="dashboard-ring dashboard-ring-water">
              <Droplets size={19} aria-hidden />
              <span className="text-sm text-muted-foreground">Hydration</span>
              <strong className="text-base">{formatMetric("waterMl", water?.waterMl)}</strong>
            </div>
            <p className="text-sm text-muted-foreground">
              {water ? `Logged ${water.date}` : "No reading yet"}
            </p>
          </section>
        </div>
      </div>
      <div className="dashboard-bottom-grid">
        <section className="dashboard-activity-card flex min-h-64 flex-col justify-between p-5">
          <div className="flex items-center gap-3">
            <span className="dashboard-icon">
              <Activity size={18} aria-hidden />
            </span>
            <h2 className="text-lg font-semibold">Activity</h2>
          </div>
          <div>
            <p className="text-4xl font-semibold tracking-tight">
              {formatMetric("steps", activity?.steps)}
            </p>
            <p className="mt-2 text-sm">
              {activity ? `Last logged ${activity.date}` : "Log your steps to see your activity"}
            </p>
          </div>
          <Link
            to="/vitals"
            className="dashboard-activity-link inline-flex w-fit items-center gap-2 text-sm font-semibold"
          >
            Log activity <ArrowRight size={15} aria-hidden />
          </Link>
        </section>
        <section className="glass-panel dashboard-sleep-card flex min-h-64 flex-col p-5">
          <div className="flex items-center gap-3">
            <span className="dashboard-icon">
              <Moon size={18} aria-hidden />
            </span>
            <h2 className="text-lg font-semibold">Sleep</h2>
          </div>
          <div className="flex flex-1 items-center justify-center gap-5">
            <div className="dashboard-sleep-ring">
              <span className="text-sm text-muted-foreground">Duration</span>
              <strong className="text-xl">{formatMetric("sleepHours", sleep?.sleepHours)}</strong>
            </div>
            <p className="max-w-28 text-sm leading-relaxed text-muted-foreground">
              {sleep ? `Last logged ${sleep.date}` : "Your sleep history starts with a log."}
            </p>
          </div>
        </section>
        <section className="glass-panel dashboard-insight-card flex min-h-64 flex-col justify-between p-5">
          <div>
            <div className="flex items-center gap-3">
              <span className="dashboard-icon">
                <Sparkles size={18} aria-hidden />
              </span>
              <h2 className="text-lg font-semibold">Your health, in context</h2>
            </div>
            <p className="mt-5 text-2xl font-semibold leading-tight tracking-tight">
              A clearer picture of you.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{pattern.summary}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/insights" className="dashboard-pill inline-flex items-center gap-2 text-sm">
              Explore insights <ArrowRight size={14} aria-hidden />
            </Link>
            <Link to="/smart-aid" className="dashboard-pill inline-flex items-center gap-2 text-sm">
              <ShieldPlus size={14} aria-hidden /> Smart Aid
              {dataset.aid.length > 0
                ? ` · ${dataset.aid.length} report${dataset.aid.length === 1 ? "" : "s"}`
                : ""}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
