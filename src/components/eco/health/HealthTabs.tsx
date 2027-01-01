import { Link } from "@tanstack/react-router";
import {
  Activity,
  BellRing,
  CalendarRange,
  FileText,
  FolderLock,
  NotebookPen,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

import { INTELLIGENCE_TAB_KEYS, type IntelligenceTab } from "@/lib/eco/health/tabs";
import { cn } from "@/lib/utils";

const TAB_META: Record<IntelligenceTab, { label: string; short: string; icon: LucideIcon }> = {
  baseline: { label: "Baseline & trends", short: "Baseline", icon: Activity },
  checkin: { label: "Daily check-in", short: "Check-in", icon: NotebookPen },
  recap: { label: "Weekly recap", short: "Recap", icon: CalendarRange },
  symptoms: { label: "Symptom tracker", short: "Symptoms", icon: Stethoscope },
  reports: { label: "Health report", short: "Report", icon: FileText },
  vault: { label: "Document vault", short: "Vault", icon: FolderLock },
  alerts: { label: "Alerts & reminders", short: "Alerts", icon: BellRing },
};

export function HealthTabs({
  active,
  alertCount,
}: {
  active: IntelligenceTab;
  alertCount: number;
}) {
  return (
    <nav aria-label="Health Intelligence sections" className="glass-panel relative p-2">
      <ul className="relative flex flex-wrap items-center gap-1">
        {INTELLIGENCE_TAB_KEYS.map((key) => {
          const meta = TAB_META[key];
          const Icon = meta.icon;
          const isActive = key === active;
          return (
            <li key={key}>
              <Link
                to="/intelligence"
                search={{ tab: key }}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="sm:hidden">{meta.short}</span>
                <span className="hidden sm:inline">{meta.label}</span>
                {key === "alerts" && alertCount > 0 ? (
                  <span
                    className={cn(
                      "grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                      isActive
                        ? "bg-background/20 text-background"
                        : "bg-status-change-soft text-status-change",
                    )}
                    aria-label={`${alertCount} alerts due`}
                  >
                    {alertCount}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
