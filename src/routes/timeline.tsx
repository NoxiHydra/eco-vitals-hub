import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/eco/AppShell";
import { levelChip } from "@/components/eco/status";
import { useEco } from "@/lib/eco/provider";
import { cn } from "@/lib/utils";

const TITLE = "Timeline — how your Aurollis pattern changed";
const DESCRIPTION =
  "A day-by-day timeline of how your measurements moved away from — and back toward — your personal Aurollis baseline.";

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

function TimelinePage() {
  const { timeline, demoMode } = useEco();

  return (
    <AppShell
      title="Timeline"
      subtitle="Each day is scored against your personal baseline, so a change is visible as it develops and as it settles back."
    >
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
      {demoMode ? (
        <p className="mt-6 text-sm text-muted-foreground">
          Demo Mode is on — every day shown here is simulated data for presentation.
        </p>
      ) : null}
    </AppShell>
  );
}
