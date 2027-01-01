import type { PatternResult } from "../patterns";
import { addDays, diffDays, weekStartIso, type UnusualReading } from "./analytics";
import type { IntelligenceTab } from "./tabs";
import { formatIsoDate, todayIso, type Checkin, type NotificationPrefs } from "./types";

export type SmartNotificationKind = "unusual" | "checkin" | "recap" | "reminder";

export interface SmartNotification {
  id: string;
  kind: SmartNotificationKind;
  title: string;
  body: string;
  tone: "info" | "watch";
  actionLabel: string;
  linkTo: "/intelligence" | "/timeline";
  tab?: IntelligenceTab;
}

const KIND_ORDER: Record<SmartNotificationKind, number> = {
  unusual: 0,
  checkin: 1,
  recap: 2,
  reminder: 3,
};

export function parseTimeToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return 20 * 60;
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return hours * 60 + minutes;
}

function formatNumber(value: number, decimals: number): string {
  return decimals === 0 ? Math.round(value).toLocaleString() : value.toFixed(decimals);
}

/**
 * Builds the list of smart, opt-in nudges the user should see right now:
 * a quiet check-in prompt, unusual-reading alerts, the weekly recap on Sunday
 * evening / Monday, and any custom reminders they scheduled.
 */
export function buildSmartNotifications(input: {
  prefs: NotificationPrefs;
  checkins: Checkin[];
  pattern: PatternResult;
  unusual: UnusualReading[];
  dismissed: string[];
  now?: Date;
}): SmartNotification[] {
  const now = input.now ?? new Date();
  const today = todayIso(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const { prefs } = input;
  const dismissed = new Set(input.dismissed);
  const list: SmartNotification[] = [];

  if (prefs.unusualReadingAlerts) {
    const recent = input.unusual
      .filter(
        (reading) =>
          reading.level === "significant" &&
          reading.adverse &&
          diffDays(today, reading.date) >= 0 &&
          diffDays(today, reading.date) <= 2,
      )
      .slice(0, 2);
    for (const reading of recent) {
      const decimals = reading.metric === "sleepHours" ? 1 : 0;
      list.push({
        id: `unusual:${reading.id}`,
        kind: "unusual",
        title: `${reading.label} ${reading.direction} your usual range`,
        body: `${formatNumber(reading.value, decimals)} ${reading.unit} on ${formatIsoDate(reading.date)} versus your usual ${formatNumber(reading.baseline, decimals)} ${reading.unit}. Many everyday things can explain this — worth keeping an eye on.`,
        tone: "watch",
        actionLabel: "See timeline",
        linkTo: "/timeline",
      });
    }
  }

  if (prefs.checkinReminderEnabled) {
    const doneToday = input.checkins.some((checkin) => checkin.date === today);
    if (!doneToday && nowMinutes >= parseTimeToMinutes(prefs.checkinReminderTime)) {
      list.push({
        id: `checkin:${today}`,
        kind: "checkin",
        title: "A quiet check-in for today",
        body: "How did you sleep and feel? It takes about 20 seconds, and it sharpens your weekly recap.",
        tone: "info",
        actionLabel: "Open check-in",
        linkTo: "/intelligence",
        tab: "checkin",
      });
    }
  }

  if (prefs.weeklyRecapEnabled) {
    const isMonday = now.getDay() === 1;
    const isSundayEvening = now.getDay() === 0 && nowMinutes >= 18 * 60;
    if (isMonday || isSundayEvening) {
      const weekStart = isMonday ? addDays(weekStartIso(today), -7) : weekStartIso(today);
      list.push({
        id: `recap:${weekStart}`,
        kind: "recap",
        title: "Your weekly recap is ready",
        body: "See last week's average sleep, energy and stress, plus anything that sat outside your usual range.",
        tone: "info",
        actionLabel: "Open recap",
        linkTo: "/intelligence",
        tab: "recap",
      });
    }
  }

  for (const reminder of prefs.customReminders) {
    if (!reminder.enabled) continue;
    if (nowMinutes < parseTimeToMinutes(reminder.time)) continue;
    list.push({
      id: `reminder:${reminder.id}:${today}`,
      kind: "reminder",
      title: reminder.label,
      body: `Scheduled for ${reminder.time}. A small nudge to keep your log current.`,
      tone: "info",
      actionLabel: "Open",
      linkTo: "/intelligence",
      tab: "alerts",
    });
  }

  return list
    .filter((item) => !dismissed.has(item.id))
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id.localeCompare(b.id))
    .slice(0, 5);
}
