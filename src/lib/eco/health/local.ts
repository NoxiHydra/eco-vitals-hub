import { DEFAULT_PREFS, type Checkin, type NotificationPrefs, type Symptom } from "./types";

const KEYS = {
  checkins: "aurollis:health:checkins:v1",
  symptoms: "aurollis:health:symptoms:v1",
  prefs: "aurollis:health:prefs:v1",
  dismissed: "aurollis:health:dismissed:v1",
  browserNotify: "aurollis:health:browser-notify:v1",
} as const;

/** Every localStorage key the Health Intelligence features own on this device. */
export const HEALTH_LOCAL_KEYS = Object.values(KEYS);

const DISMISSAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; the in-memory state still works for this session.
  }
}

export function loadLocalCheckins(): Checkin[] {
  const list = read<Checkin[]>(KEYS.checkins, []);
  return Array.isArray(list) ? list.filter((item) => typeof item?.date === "string") : [];
}

export function saveLocalCheckins(checkins: Checkin[]) {
  write(KEYS.checkins, checkins);
}

export function loadLocalSymptoms(): Symptom[] {
  const list = read<Symptom[]>(KEYS.symptoms, []);
  return Array.isArray(list)
    ? list.filter((item) => typeof item?.id === "string" && typeof item?.startedOn === "string")
    : [];
}

export function saveLocalSymptoms(symptoms: Symptom[]) {
  write(KEYS.symptoms, symptoms);
}

export function loadLocalPrefs(): NotificationPrefs {
  const stored = read<Partial<NotificationPrefs>>(KEYS.prefs, {});
  return {
    ...DEFAULT_PREFS,
    ...stored,
    customReminders: Array.isArray(stored.customReminders) ? stored.customReminders : [],
  };
}

export function saveLocalPrefs(prefs: NotificationPrefs) {
  write(KEYS.prefs, prefs);
}

/** Ids of alerts the user has already acknowledged, scoped to the alert's own date. */
export function loadDismissedIds(now: number = Date.now()): string[] {
  const stored = read<Record<string, number>>(KEYS.dismissed, {});
  const fresh = Object.entries(stored).filter(
    ([, at]) => typeof at === "number" && now - at < DISMISSAL_TTL_MS,
  );
  if (fresh.length !== Object.keys(stored).length) {
    write(KEYS.dismissed, Object.fromEntries(fresh));
  }
  return fresh.map(([id]) => id);
}

export function saveDismissedIds(ids: string[], now: number = Date.now()) {
  write(KEYS.dismissed, Object.fromEntries(ids.map((id) => [id, now])));
}

export function loadBrowserNotifyEnabled(): boolean {
  return read<boolean>(KEYS.browserNotify, false) === true;
}

export function saveBrowserNotifyEnabled(enabled: boolean) {
  write(KEYS.browserNotify, enabled);
}
