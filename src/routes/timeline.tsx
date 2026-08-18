import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/eco/AppShell";
import { levelChip } from "@/components/eco/status";
import { useEco } from "@/lib/eco/provider";

const TITLE = "Timeline — how your EcoVitals 2.0 pattern changed";
const DESCRIPTION =
  "A day-by-day timeline of how your measurements moved away from — and back toward — your personal EcoVitals 2.0 baseline.";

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
        <ol className="relative space-y-3 border-l-2 border-border/60 pl-6">
          {[...timeline].reverse().map((point, i) => {
            const date = new Date(`${point.date}T12:00:00Z`);
            const isLatest = i === 0;
            return (
              <li key={point.date} className="relative">
                <span
                  className={`absolute -left-[1.85rem] top-5 size-3.5 rounded-full ring-4 ring-background transition-transform ${DOT_COLOR[point.level] ?? "bg-muted-foreground"} ${isLatest ? "scale-125" : ""}`}
                  aria-hidden
                />
                <div
                  className={`glass-panel flex flex-wrap items-center gap-3 p-4 transition-shadow hover:shadow-lift ${
                    isLatest ? "ring-1 ring-primary/30" : ""
                  }`}
                >
                  <div className="min-w-28">
                    <p className="font-display font-bold uppercase">
                      {date.toLocaleDateString(undefined, { weekday: "short" })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {date.toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${levelChip[point.level]}`}
                  >
                    {point.label}
                  </span>
                  <p className="ml-auto text-xs text-muted-foreground">{point.detail}</p>
                  {point.record.simulated ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                      Simulated
                    </span>
                  ) : null}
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
