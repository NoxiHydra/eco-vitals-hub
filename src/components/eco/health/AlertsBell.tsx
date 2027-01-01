import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { useHealth } from "@/lib/eco/health/provider";
import { cn } from "@/lib/utils";

/** Header shortcut to the due alerts on the Health Intelligence hub. */
export function AlertsBell({ className }: { className?: string }) {
  const { notifications } = useHealth();
  const count = notifications.length;

  return (
    <Link
      to="/intelligence"
      search={{ tab: "alerts" }}
      aria-label={count > 0 ? `Alerts and reminders — ${count} waiting` : "Alerts and reminders"}
      title="Alerts & reminders"
      className={cn(
        "relative grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Bell className="size-[18px]" aria-hidden />
      {count > 0 ? (
        <span
          className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-status-change px-1 text-[10px] font-bold leading-4 text-background"
          aria-hidden
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}
