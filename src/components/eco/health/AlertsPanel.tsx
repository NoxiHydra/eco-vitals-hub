import { Link } from "@tanstack/react-router";
import {
  Activity,
  BellRing,
  CalendarRange,
  Clock,
  Loader2,
  NotebookPen,
  Plus,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useHealth } from "@/lib/eco/health/provider";
import type { SmartNotification, SmartNotificationKind } from "@/lib/eco/health/notifications";
import {
  MAX_CUSTOM_REMINDERS,
  type CustomReminder,
  type NotificationPrefs,
} from "@/lib/eco/health/types";
import { cn } from "@/lib/utils";

const KIND_ICON: Record<SmartNotificationKind, typeof BellRing> = {
  unusual: Activity,
  checkin: NotebookPen,
  recap: CalendarRange,
  reminder: Clock,
};

function NotificationAction({
  item,
  onNavigate,
}: {
  item: SmartNotification;
  onNavigate?: (() => void) | undefined;
}) {
  const className = "text-link text-sm";
  if (item.linkTo === "/timeline") {
    return (
      <Link to="/timeline" className={className} onClick={onNavigate}>
        {item.actionLabel}
      </Link>
    );
  }
  return (
    <Link
      to="/intelligence"
      search={item.tab ? { tab: item.tab } : {}}
      className={className}
      onClick={onNavigate}
    >
      {item.actionLabel}
    </Link>
  );
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} aria-label={label} />
    </div>
  );
}

export function AlertsPanel({ onNavigate }: { onNavigate?: () => void }) {
  const {
    notifications,
    dismissNotification,
    prefs,
    updatePrefs,
    storageMode,
    syncError,
    clearSyncError,
    browserNotifyEnabled,
    enableBrowserNotifications,
    disableBrowserNotifications,
  } = useHealth();

  const [reminderLabel, setReminderLabel] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const [savingReminder, setSavingReminder] = useState(false);
  const [enablingBrowser, setEnablingBrowser] = useState(false);

  const browserSupported = typeof Notification !== "undefined";

  async function patch(next: Partial<NotificationPrefs>, failure: string) {
    const ok = await updatePrefs(next);
    if (!ok) toast.error(failure);
  }

  async function addReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = reminderLabel.trim();
    if (!label) {
      toast.error("Name the reminder first.");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(reminderTime)) {
      toast.error("Pick a time for the reminder.");
      return;
    }
    if (prefs.customReminders.length >= MAX_CUSTOM_REMINDERS) {
      toast.error(`You can keep up to ${MAX_CUSTOM_REMINDERS} custom reminders.`);
      return;
    }
    setSavingReminder(true);
    const reminder: CustomReminder = {
      id: crypto.randomUUID(),
      label: label.slice(0, 80),
      time: reminderTime,
      enabled: true,
    };
    const ok = await updatePrefs({ customReminders: [...prefs.customReminders, reminder] });
    setSavingReminder(false);
    if (ok) {
      setReminderLabel("");
      toast.success("Reminder added.");
    } else {
      toast.error("Couldn't save that reminder.");
    }
  }

  async function toggleReminder(id: string, enabled: boolean) {
    const next = prefs.customReminders.map((reminder) =>
      reminder.id === id ? { ...reminder, enabled } : reminder,
    );
    await patch({ customReminders: next }, "Couldn't update that reminder.");
  }

  async function removeReminder(id: string) {
    const next = prefs.customReminders.filter((reminder) => reminder.id !== id);
    const ok = await updatePrefs({ customReminders: next });
    if (ok) toast.success("Reminder removed.");
    else toast.error("Couldn't remove that reminder.");
  }

  async function handleEnableBrowser() {
    setEnablingBrowser(true);
    const ok = await enableBrowserNotifications();
    setEnablingBrowser(false);
    if (ok) toast.success("Browser notifications are on for due nudges.");
    else toast.error("Your browser didn't allow notifications. In-app alerts still work here.");
  }

  return (
    <section
      aria-labelledby="alerts-heading"
      className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
    >
      <div className="flex flex-col gap-4">
        <div className="glass-panel relative p-5 sm:p-6">
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="alerts-heading" className="font-display text-2xl font-medium tracking-tight">
                Due now
              </h2>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                Smart, opt-in nudges: a quiet check-in prompt, unusual-reading alerts, the weekly
                recap and any reminder you schedule.
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
                notifications.length > 0
                  ? "bg-status-change-soft text-status-change"
                  : "bg-status-normal-soft text-status-normal",
              )}
            >
              {notifications.length === 0 ? "All caught up" : `${notifications.length} waiting`}
            </span>
          </div>

          {notifications.length === 0 ? (
            <p className="relative mt-5 rounded-2xl bg-muted/60 px-4 py-4 text-sm leading-relaxed text-muted-foreground">
              Nothing is waiting for you right now. When a reading sits clearly outside your usual
              range, when your check-in is due, or when your weekly recap is ready, it will appear
              here — calmly, and only if you have it switched on.
            </p>
          ) : (
            <ul className="relative mt-5 flex flex-col gap-3">
              {notifications.map((item) => {
                const Icon = KIND_ICON[item.kind];
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "glass-tile flex items-start gap-3 p-4",
                      item.tone === "watch" && "mesh-status-change",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-2xl",
                        item.tone === "watch"
                          ? "bg-status-change-soft text-status-change"
                          : "bg-muted text-foreground",
                      )}
                      aria-hidden
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {item.body}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-4">
                        <NotificationAction item={item} onNavigate={onNavigate} />
                        <button
                          type="button"
                          onClick={() => dismissNotification(item.id)}
                          className="cursor-pointer text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="glass-tile p-4 text-xs leading-relaxed text-muted-foreground">
          {storageMode === "account" ? (
            <p>
              <span className="font-semibold text-foreground">Saved to your account.</span>{" "}
              Check-ins, symptoms, preferences and document lists follow you across devices.
            </p>
          ) : (
            <p>
              <span className="font-semibold text-foreground">Saved on this device only.</span> Sign
              in to sync check-ins, symptoms and preferences to your account.
            </p>
          )}
          {syncError ? (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-status-change">
              {syncError}
              <button
                type="button"
                onClick={clearSyncError}
                className="cursor-pointer font-semibold underline underline-offset-4"
              >
                Dismiss
              </button>
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="glass-panel relative p-5 sm:p-6">
          <h3 className="relative font-display text-lg font-medium tracking-tight">
            What you get nudged about
          </h3>
          <div className="relative mt-2 divide-y divide-border/60">
            <ToggleRow
              id="pref-checkin"
              label="Daily check-in reminder"
              description="Once a day, if you have not checked in yet."
              checked={prefs.checkinReminderEnabled}
              onCheckedChange={(next) =>
                void patch({ checkinReminderEnabled: next }, "Couldn't update that preference.")
              }
            />
            {prefs.checkinReminderEnabled ? (
              <div className="flex items-center justify-between gap-4 py-3">
                <Label htmlFor="pref-checkin-time" className="text-sm font-medium">
                  Reminder time
                </Label>
                <Input
                  id="pref-checkin-time"
                  type="time"
                  value={prefs.checkinReminderTime}
                  onChange={(event) =>
                    void patch(
                      { checkinReminderTime: event.target.value },
                      "Couldn't update the reminder time.",
                    )
                  }
                  className="w-32"
                />
              </div>
            ) : null}
            <ToggleRow
              id="pref-unusual"
              label="Unusual reading alerts"
              description="A heads-up when a reading sits clearly outside your own baseline for two days or more."
              checked={prefs.unusualReadingAlerts}
              onCheckedChange={(next) =>
                void patch({ unusualReadingAlerts: next }, "Couldn't update that preference.")
              }
            />
            <ToggleRow
              id="pref-recap"
              label="Weekly recap"
              description="Ready Sunday evening and waiting for you Monday."
              checked={prefs.weeklyRecapEnabled}
              onCheckedChange={(next) =>
                void patch({ weeklyRecapEnabled: next }, "Couldn't update that preference.")
              }
            />
          </div>
        </div>

        <div className="glass-panel relative p-5 sm:p-6">
          <div className="relative flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-medium tracking-tight">Your reminders</h3>
            <span className="text-xs text-muted-foreground">
              {prefs.customReminders.length}/{MAX_CUSTOM_REMINDERS}
            </span>
          </div>
          {prefs.customReminders.length === 0 ? (
            <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">
              No custom reminders yet. Add one for anything you want to remember — a medication, a
              walk, a glass of water before bed.
            </p>
          ) : (
            <ul className="relative mt-3 flex flex-col gap-2">
              {prefs.customReminders.map((reminder) => (
                <li
                  key={reminder.id}
                  className="glass-tile flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{reminder.label}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">{reminder.time}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Switch
                      checked={reminder.enabled}
                      onCheckedChange={(next) => void toggleReminder(reminder.id, next)}
                      aria-label={`Enable reminder ${reminder.label}`}
                    />
                    <button
                      type="button"
                      onClick={() => void removeReminder(reminder.id)}
                      aria-label={`Remove reminder ${reminder.label}`}
                      className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={addReminder}
            className="relative mt-4 flex flex-col gap-2 sm:flex-row"
            noValidate
          >
            <div className="flex-1">
              <Label htmlFor="reminder-label" className="sr-only">
                Reminder name
              </Label>
              <Input
                id="reminder-label"
                maxLength={80}
                placeholder="e.g. Evening medication"
                value={reminderLabel}
                onChange={(event) => setReminderLabel(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="reminder-time" className="sr-only">
                Reminder time
              </Label>
              <Input
                id="reminder-time"
                type="time"
                value={reminderTime}
                onChange={(event) => setReminderTime(event.target.value)}
                className="w-32"
              />
            </div>
            <Button type="submit" variant="outline" disabled={savingReminder}>
              {savingReminder ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Plus className="size-4" aria-hidden />
              )}
              Add
            </Button>
          </form>
        </div>

        <div className="glass-tile p-4">
          <h4 className="text-sm font-semibold">Browser notifications</h4>
          {!browserSupported ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              This browser does not support notifications. Alerts still appear in the list on this
              page whenever you open Aurollis.
            </p>
          ) : browserNotifyEnabled ? (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-relaxed text-muted-foreground">
                On. Due nudges can also appear as system notifications on this device.
              </p>
              <Button size="sm" variant="outline" onClick={disableBrowserNotifications}>
                Turn off
              </Button>
            </div>
          ) : (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Optional: let due nudges show as system notifications while Aurollis is open.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleEnableBrowser()}
                disabled={enablingBrowser}
              >
                {enablingBrowser ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                Enable
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
