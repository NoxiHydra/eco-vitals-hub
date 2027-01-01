import { Link } from "@tanstack/react-router";
import { ArrowRight, BellRing, CalendarCheck2, Gauge, NotebookPen } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { addDays, buildBaselineInsights } from "@/lib/eco/health/analytics";
import { useHealth } from "@/lib/eco/health/provider";
import { todayIso } from "@/lib/eco/health/types";
import { useEco } from "@/lib/eco/provider";

/** Compact dashboard entry point into the Health Intelligence hub. */
export function HealthInsightsCard() {
  const { records, baseline } = useEco();
  const { checkins, symptoms, notifications } = useHealth();
  const overview = useMemo(() => buildBaselineInsights(records, baseline), [records, baseline]);
  const today = todayIso();
  const checkedInToday = checkins.some((checkin) => checkin.date === today);
  const weekCheckins = checkins.filter((checkin) => checkin.date >= addDays(today, -6)).length;
  const next = notifications[0];

  const tiles = [
    {
      icon: Gauge,
      label: "Baseline",
      value: overview.insufficient
        ? `${overview.daysTracked} of ${overview.requiredDays} days`
        : "Ready to compare",
      hint: overview.insufficient
        ? "Keep logging to make it reliable"
        : "Recent window vs your usual range",
    },
    {
      icon: NotebookPen,
      label: "Check-ins this week",
      value: `${weekCheckins} of 7 days`,
      hint:
        symptoms.length > 0
          ? `${symptoms.length} symptom${symptoms.length === 1 ? "" : "s"} logged in total`
          : "Sleep, energy, stress and mood",
    },
    {
      icon: BellRing,
      label: "Next nudge",
      value: next ? next.title : "Nothing due",
      hint: next ? next.body : "You are all caught up",
    },
  ];

  return (
    <section
      aria-labelledby="health-intelligence-card-heading"
      className="glass-panel relative p-5 sm:p-7"
    >
      <div className="relative flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="health-intelligence-card-heading"
            className="font-display text-2xl font-medium tracking-tight"
          >
            Health Intelligence
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Daily check-ins, a symptom log, your private document vault, a weekly recap and a report
            you can take to an appointment.
          </p>
        </div>
        <Link to="/intelligence" className="text-link">
          Open Health Intelligence <ArrowRight size={15} aria-hidden />
        </Link>
      </div>

      <ul className="relative mt-5 grid gap-3 sm:grid-cols-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <li key={tile.label} className="glass-tile p-4">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <Icon className="size-3.5" aria-hidden />
                {tile.label}
              </p>
              <p className="mt-2 line-clamp-2 font-display text-lg font-medium leading-snug">
                {tile.value}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {tile.hint}
              </p>
            </li>
          );
        })}
      </ul>

      <div className="relative mt-4 flex flex-wrap items-center gap-3">
        {checkedInToday ? (
          <>
            <span className="inline-flex items-center gap-2 rounded-full bg-status-normal-soft px-3 py-1.5 text-xs font-semibold text-status-normal">
              <CalendarCheck2 className="size-3.5" aria-hidden />
              Today&apos;s check-in is done
            </span>
            <Link to="/intelligence" search={{ tab: "checkin" }} className="text-link text-sm">
              Edit check-in <ArrowRight size={14} aria-hidden />
            </Link>
          </>
        ) : (
          <Button asChild size="sm">
            <Link to="/intelligence" search={{ tab: "checkin" }}>
              <NotebookPen className="size-4" aria-hidden />
              Start today&apos;s check-in
            </Link>
          </Button>
        )}
      </div>
    </section>
  );
}
