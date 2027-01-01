import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/eco/AppShell";
import { levelChip } from "@/components/eco/status";
import {
  TIMELINE_CATEGORY_LABELS,
  TIMELINE_CATEGORY_ORDER,
  buildHealthTimeline,
  type TimelineCategory,
  type TimelineEvent,
} from "@/lib/eco/health/analytics";
import { useHealth } from "@/lib/eco/health/provider";
import { useEco } from "@/lib/eco/provider";
import { cn } from "@/lib/utils";

const TITLE = "Timeline — how your Aurollis pattern changed";
const DESCRIPTION =
  "A day-by-day timeline of how your measurements moved away from — and back toward — your personal Aurollis baseline, alongside check-ins, notes, symptoms and documents.";

export const Route = createFileRoute("/timeline")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: TimelinePage,
});

const DOT_COLOR: Record<string, string> = {
  significant: "bg-status-important",
  mild: "bg-status-change",
  recovering: "bg-primary",
  normal: "bg-status-normal",
};

const CARD_TONE: Record<string, string> = {
  significant: "mesh-status-important",
  mild: "mesh-status-change",
  recovering: "",
  normal: "mesh-status-normal",
};

const CATEGORY_CHIP: Record<TimelineCategory, string> = {
  vital: "bg-muted text-muted-foreground",
  unusual: "bg-status-change-soft text-status-change",
  checkin: "bg-accent text-accent-foreground",
  note: "bg-accent text-accent-foreground",
  symptom: "bg-status-important-soft text-status-important",
  document: "bg-muted text-muted-foreground",
};

function eventChipClass(event: TimelineEvent): string {
  if (event.tone === "mild") return levelChip["mild"] ?? "";
  if (event.tone === "significant") return levelChip["significant"] ?? "";
  return CATEGORY_CHIP[event.category];
}

function formatEventDate(iso: string): { weekday: string; day: string } {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return { weekday: "", day: iso };
  return {
    weekday: date.toLocaleDateString(undefined, { weekday: "short" }),
    day: date.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
  };
}

type FilterKey = "all" | TimelineCategory;

function UnifiedFeed() {
  const { records, baseline } = useEco();
  const { checkins, symptoms, documents } = useHealth();
  const [filter, setFilter] = useState<FilterKey>("all");

  const feed = useMemo(
    () => buildHealthTimeline({ records, baseline, checkins, symptoms, documents, days: 30 }),
    [records, baseline, checkins, symptoms, documents],
  );

  const counts = useMemo(() => {
    const map = new Map<TimelineCategory, number>();
    for (const event of feed.events) map.set(event.category, (map.get(event.category) ?? 0) + 1);
    return map;
  }, [feed.events]);

  const visible =
    filter === "all" ? feed.events : feed.events.filter((event) => event.category === filter);

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "Everything", count: feed.events.length },
    ...TIMELINE_CATEGORY_ORDER.map((category) => ({
      key: category as FilterKey,
      label: TIMELINE_CATEGORY_LABELS[category],
      count: counts.get(category) ?? 0,
    })),
  ];

  return (
    <section aria-labelledby="feed-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="feed-heading" className="font-display text-2xl font-medium tracking-tight">
          Everything you&apos;ve logged
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          The last 30 days in one place: daily readings, single readings outside your usual range,
          check-ins, notes, symptoms and documents.
        </p>
      </div>

      {feed.patterns.length > 0 ? (
        <div className="flex flex-col gap-3" aria-label="Possible patterns">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Possible patterns to reflect on
          </h3>
          {feed.patterns.map((pattern) => (
            <article key={pattern.id} className="glass-panel relative p-5">
              <div className="relative flex flex-wrap items-start justify-between gap-3">
                <p className="font-display text-lg font-medium leading-snug">{pattern.label}</p>
                <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {formatEventDate(pattern.from).day}
                  {pattern.from !== pattern.to ? ` – ${formatEventDate(pattern.to).day}` : ""}
                </span>
              </div>
              <ul className="relative mt-3 flex flex-col gap-1.5">
                {pattern.events.map((event) => (
                  <li key={event.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatEventDate(event.date).day}
                    </span>
                    <span className="font-medium">{event.title}</span>
                  </li>
                ))}
              </ul>
              <p className="relative mt-3 text-xs leading-relaxed text-muted-foreground">
                {pattern.note}
              </p>
            </article>
          ))}
        </div>
      ) : null}

      <div className="glass-panel relative p-5 sm:p-6">
        <div
          className="relative flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter timeline entries"
        >
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                filter === item.key
                  ? "bg-foreground text-background"
                  : "bg-[var(--glass-chip-bg)] text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              <span className="tabular-nums opacity-70">{item.count}</span>
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <p className="relative mt-5 text-sm leading-relaxed text-muted-foreground">
            {feed.events.length === 0
              ? "Nothing logged in the last 30 days yet. Add readings on Vitals, a check-in in Health Intelligence, or start Demo Mode."
              : "No entries of this kind in the last 30 days."}
          </p>
        ) : (
          <ol className="relative mt-5 flex flex-col gap-2.5" aria-label="Health entries">
            {visible.map((event) => {
              const date = formatEventDate(event.date);
              return (
                <li
                  key={event.id}
                  className="glass-tile flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4"
                >
                  <div className="w-16 shrink-0">
                    <p className="font-display text-sm font-medium uppercase tracking-tight">
                      {date.weekday}
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">{date.day}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          eventChipClass(event),
                        )}
                      >
                        {TIMELINE_CATEGORY_LABELS[event.category]}
                      </span>
                      <p className="font-medium leading-snug">{event.title}</p>
                    </div>
                    <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">
                      {event.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

function TimelinePage() {
  const { timeline, demoMode } = useEco();

  return (
    <AppShell
      title="Timeline"
      subtitle="Each day is scored against your personal baseline, so a change is visible as it develops and as it settles back. Check-ins, symptoms and documents sit alongside it."
    >
      <div className="flex flex-col gap-10">
        <UnifiedFeed />

        <section aria-labelledby="pattern-timeline-heading" className="flex flex-col gap-4">
          <div>
            <h2
              id="pattern-timeline-heading"
              className="font-display text-2xl font-medium tracking-tight"
            >
              How your pattern changed day by day
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Every logged day of sleep, activity, hydration and resting heart rate, scored against
              your own baseline.
            </p>
          </div>
          {timeline.length === 0 ? (
            <p className="glass-panel p-6 text-muted-foreground">
              No days logged yet. Add measurements on the Vitals page or start Demo Mode.
            </p>
          ) : (
            <ol className="relative flex flex-col gap-3 pl-8" aria-label="Day by day pattern">
              <span className="timeline-rail" aria-hidden />
              {[...timeline].reverse().map((point, i) => {
                const date = new Date(`${point.date}T12:00:00Z`);
                const isLatest = i === 0;
                return (
                  <li key={point.date} className="relative">
                    <span
                      className={cn(
                        "absolute -left-8 top-6 size-3.5 rounded-full ring-4 ring-background transition-transform",
                        DOT_COLOR[point.level] ?? "bg-muted-foreground",
                        isLatest && "scale-125",
                      )}
                      aria-hidden
                    />
                    <div
                      className={cn(
                        "mesh-card mesh-frost flex flex-wrap items-center gap-3 p-4",
                        CARD_TONE[point.level],
                      )}
                    >
                      <div className="min-w-28">
                        <p className="font-display font-medium uppercase tracking-tight">
                          {date.toLocaleDateString(undefined, { weekday: "short" })}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {date.toLocaleDateString(undefined, {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${levelChip[point.level]}`}
                      >
                        {point.label}
                      </span>
                      {isLatest ? (
                        <span className="glass-chip px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                          Latest
                        </span>
                      ) : null}
                      {point.record.simulated ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Simulated
                        </span>
                      ) : null}
                      <p className="ml-auto text-xs text-muted-foreground">{point.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {demoMode ? (
          <p className="text-sm text-muted-foreground">
            Demo Mode is on — daily readings and baseline comparisons shown here are simulated data
            for presentation. Check-ins, symptoms and documents are your real entries.
          </p>
        ) : null}
      </div>
    </AppShell>
  );
}
