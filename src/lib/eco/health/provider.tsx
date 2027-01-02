import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/lib/auth/provider";
import { useEco } from "@/lib/eco/provider";

import { addDays, detectUnusualReadings } from "./analytics";
import {
  createDocumentSignedUrl,
  deleteCheckin,
  deleteHealthDocument,
  deleteSymptom,
  insertSymptom,
  pullHealthExtras,
  uploadHealthDocument,
  upsertCheckin,
  upsertPrefs,
} from "./cloud";
import {
  loadBrowserNotifyEnabled,
  loadDismissedIds,
  loadLocalCheckins,
  loadLocalPrefs,
  loadLocalSymptoms,
  saveBrowserNotifyEnabled,
  saveDismissedIds,
  saveLocalCheckins,
  saveLocalPrefs,
  saveLocalSymptoms,
  HEALTH_LOCAL_KEYS,
} from "./local";
import { buildSmartNotifications, type SmartNotification } from "./notifications";
import {
  DEFAULT_PREFS,
  MAX_DOCUMENT_BYTES,
  ALLOWED_DOCUMENT_MIME,
  todayIso,
  type Checkin,
  type DocumentCategory,
  type HealthDocument,
  type NotificationPrefs,
  type Symptom,
} from "./types";

export type HealthStorageMode = "account" | "device";

export type UploadDocumentResult =
  { ok: true; document: HealthDocument } | { ok: false; error: string };

export interface HealthContextValue {
  /** True once device data has been read; account data may still be loading. */
  ready: boolean;
  storageMode: HealthStorageMode;
  /** True while signed-in records are being pulled from the account. */
  syncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  /** Empties the in-memory records after an account-wide data wipe. */
  clearLocalState: () => void;
  checkins: Checkin[];
  symptoms: Symptom[];
  documents: HealthDocument[];
  prefs: NotificationPrefs;
  notifications: SmartNotification[];
  browserNotifyEnabled: boolean;
  saveCheckin: (checkin: Checkin) => Promise<boolean>;
  removeCheckin: (date: string) => Promise<boolean>;
  addSymptom: (input: {
    name: string;
    severity: number;
    startedOn: string;
    durationDays?: number | undefined;
    notes?: string | undefined;
  }) => Promise<boolean>;
  removeSymptom: (id: string) => Promise<boolean>;
  uploadDocument: (input: {
    file: File;
    title: string;
    category: DocumentCategory;
    documentDate: string;
  }) => Promise<UploadDocumentResult>;
  removeDocument: (doc: HealthDocument) => Promise<boolean>;
  openDocument: (doc: HealthDocument) => Promise<{ url: string } | { error: string }>;
  updatePrefs: (patch: Partial<NotificationPrefs>) => Promise<boolean>;
  dismissNotification: (id: string) => void;
  enableBrowserNotifications: () => Promise<boolean>;
  disableBrowserNotifications: () => void;
}

const HealthContext = createContext<HealthContextValue | null>(null);

function byDateDesc(a: string, b: string): number {
  return b.localeCompare(a);
}

function clampScale(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(5, Math.max(1, Math.round(value)));
}

function normalizeCheckin(checkin: Checkin): Checkin {
  const notes = checkin.notes?.trim();
  const sleepHours =
    typeof checkin.sleepHours === "number" && Number.isFinite(checkin.sleepHours)
      ? Math.min(24, Math.max(0, Math.round(checkin.sleepHours * 10) / 10))
      : undefined;
  const normalized: Checkin = { date: checkin.date };
  if (sleepHours !== undefined) normalized.sleepHours = sleepHours;
  const sleepQuality = clampScale(checkin.sleepQuality);
  if (sleepQuality !== undefined) normalized.sleepQuality = sleepQuality;
  const energy = clampScale(checkin.energy);
  if (energy !== undefined) normalized.energy = energy;
  const stress = clampScale(checkin.stress);
  if (stress !== undefined) normalized.stress = stress;
  const mood = clampScale(checkin.mood);
  if (mood !== undefined) normalized.mood = mood;
  if (notes) normalized.notes = notes.slice(0, 2000);
  return normalized;
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

export function HealthProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { records, baseline, pattern } = useEco();

  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<HealthStorageMode>("device");
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [documents, setDocuments] = useState<HealthDocument[]>([]);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [browserNotifyEnabled, setBrowserNotifyEnabled] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const applyDeviceData = useCallback(() => {
    setCheckins(loadLocalCheckins().sort((a, b) => byDateDesc(a.date, b.date)));
    setSymptoms(loadLocalSymptoms().sort((a, b) => byDateDesc(a.startedOn, b.startedOn)));
    setDocuments([]);
    setPrefs(loadLocalPrefs());
  }, []);

  useEffect(() => {
    applyDeviceData();
    setDismissed(loadDismissedIds());
    setBrowserNotifyEnabled(loadBrowserNotifyEnabled());
    setReady(true);
  }, [applyDeviceData]);

  // Keep relative nudges (check-in reminder, recap, custom reminders) current.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Restore the signed-in account's Health Intelligence records. A brand-new
  // account inherits whatever was logged on this device before signing in.
  useEffect(() => {
    if (!ready) return;
    if (!userId) {
      setStorageMode("device");
      setSyncing(false);
      setSyncError(null);
      applyDeviceData();
      return;
    }

    let cancelled = false;
    setStorageMode("account");
    setSyncing(true);
    setSyncError(null);

    void (async () => {
      try {
        const cloud = await pullHealthExtras(userId);
        if (cancelled) return;

        const cloudEmpty =
          cloud.checkins.length === 0 &&
          cloud.symptoms.length === 0 &&
          cloud.documents.length === 0 &&
          !cloud.hasPrefsRow;
        const localCheckins = loadLocalCheckins();
        const localSymptoms = loadLocalSymptoms();
        const localPrefs = loadLocalPrefs();
        const hasLocalData =
          localCheckins.length > 0 ||
          localSymptoms.length > 0 ||
          localPrefs.customReminders.length > 0;

        if (cloudEmpty && hasLocalData) {
          await Promise.all([
            ...localCheckins.map((checkin) => upsertCheckin(userId, checkin)),
            ...localSymptoms.map((symptom) =>
              insertSymptom(userId, {
                name: symptom.name,
                severity: symptom.severity,
                startedOn: symptom.startedOn,
                durationDays: symptom.durationDays,
                notes: symptom.notes,
              }),
            ),
            upsertPrefs(userId, localPrefs),
          ]);
          if (cancelled) return;
          setCheckins(localCheckins.sort((a, b) => byDateDesc(a.date, b.date)));
          setSymptoms(localSymptoms.sort((a, b) => byDateDesc(a.startedOn, b.startedOn)));
          setDocuments([]);
          setPrefs(localPrefs);
          for (const key of HEALTH_LOCAL_KEYS) {
            try {
              localStorage.removeItem(key);
            } catch {
              // Storage can be blocked; the account copy is already saved.
            }
          }
        } else {
          setCheckins(cloud.checkins.sort((a, b) => byDateDesc(a.date, b.date)));
          setSymptoms(cloud.symptoms.sort((a, b) => byDateDesc(a.startedOn, b.startedOn)));
          setDocuments(cloud.documents.sort((a, b) => byDateDesc(a.documentDate, b.documentDate)));
          setPrefs(cloud.prefs);
        }
      } catch (error) {
        console.error("[v0] health data restore failed", error);
        if (!cancelled) {
          setSyncError(
            "Could not reach your account, so Health Intelligence is showing this device's copy.",
          );
          applyDeviceData();
        }
      } finally {
        if (!cancelled) setSyncing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, userId, applyDeviceData]);

  const saveCheckin = useCallback(
    async (checkin: Checkin): Promise<boolean> => {
      const normalized = normalizeCheckin(checkin);
      if (userId) {
        try {
          const saved = await upsertCheckin(userId, normalized);
          setCheckins((prev) =>
            [saved, ...prev.filter((item) => item.date !== saved.date)].sort((a, b) =>
              byDateDesc(a.date, b.date),
            ),
          );
          return true;
        } catch (error) {
          console.error("[v0] check-in save failed", error);
          setSyncError(errorMessage(error, "Could not save that check-in to your account."));
          return false;
        }
      }
      setCheckins((prev) => {
        const next = [normalized, ...prev.filter((item) => item.date !== normalized.date)].sort(
          (a, b) => byDateDesc(a.date, b.date),
        );
        saveLocalCheckins(next);
        return next;
      });
      return true;
    },
    [userId],
  );

  const removeCheckin = useCallback(
    async (date: string): Promise<boolean> => {
      if (userId) {
        try {
          await deleteCheckin(userId, date);
        } catch (error) {
          console.error("[v0] check-in delete failed", error);
          setSyncError(errorMessage(error, "Could not delete that check-in."));
          return false;
        }
        setCheckins((prev) => prev.filter((item) => item.date !== date));
        return true;
      }
      setCheckins((prev) => {
        const next = prev.filter((item) => item.date !== date);
        saveLocalCheckins(next);
        return next;
      });
      return true;
    },
    [userId],
  );

  const addSymptom = useCallback(
    async (input: {
      name: string;
      severity: number;
      startedOn: string;
      durationDays?: number | undefined;
      notes?: string | undefined;
    }): Promise<boolean> => {
      const name = input.name.trim().slice(0, 120);
      if (!name) return false;
      if (userId) {
        try {
          const saved = await insertSymptom(userId, { ...input, name });
          setSymptoms((prev) =>
            [saved, ...prev].sort((a, b) => byDateDesc(a.startedOn, b.startedOn)),
          );
          return true;
        } catch (error) {
          console.error("[v0] symptom save failed", error);
          setSyncError(errorMessage(error, "Could not save that symptom."));
          return false;
        }
      }
      const notes = input.notes?.trim();
      const created: Symptom = {
        id: crypto.randomUUID(),
        name,
        severity: clampScale(input.severity) ?? 3,
        startedOn: input.startedOn,
        durationDays:
          typeof input.durationDays === "number" && Number.isFinite(input.durationDays)
            ? Math.min(365, Math.max(0, Math.round(input.durationDays)))
            : undefined,
        notes: notes ? notes.slice(0, 1000) : undefined,
        createdAt: new Date().toISOString(),
      };
      setSymptoms((prev) => {
        const next = [created, ...prev].sort((a, b) => byDateDesc(a.startedOn, b.startedOn));
        saveLocalSymptoms(next);
        return next;
      });
      return true;
    },
    [userId],
  );

  const removeSymptom = useCallback(
    async (id: string): Promise<boolean> => {
      if (userId) {
        try {
          await deleteSymptom(userId, id);
        } catch (error) {
          console.error("[v0] symptom delete failed", error);
          setSyncError(errorMessage(error, "Could not delete that symptom."));
          return false;
        }
        setSymptoms((prev) => prev.filter((item) => item.id !== id));
        return true;
      }
      setSymptoms((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveLocalSymptoms(next);
        return next;
      });
      return true;
    },
    [userId],
  );

  const uploadDocument = useCallback(
    async (input: {
      file: File;
      title: string;
      category: DocumentCategory;
      documentDate: string;
    }): Promise<UploadDocumentResult> => {
      if (!userId) {
        return {
          ok: false,
          error:
            "Sign in to store documents in your private vault. Nothing uploaded is kept on this device.",
        };
      }
      const title = input.title.trim().slice(0, 160);
      if (!title) return { ok: false, error: "Give the document a short title first." };
      if (!ALLOWED_DOCUMENT_MIME[input.file.type]) {
        return {
          ok: false,
          error: "Unsupported file type. Use PDF, PNG, JPG, WEBP, HEIC or HEIF.",
        };
      }
      if (input.file.size > MAX_DOCUMENT_BYTES) {
        return { ok: false, error: "That file is larger than 15 MB." };
      }
      try {
        const saved = await uploadHealthDocument(userId, { ...input, title });
        setDocuments((prev) =>
          [saved, ...prev].sort((a, b) => byDateDesc(a.documentDate, b.documentDate)),
        );
        return { ok: true, document: saved };
      } catch (error) {
        console.error("[v0] document upload failed", error);
        return { ok: false, error: errorMessage(error, "Upload failed. Please try again.") };
      }
    },
    [userId],
  );

  const removeDocument = useCallback(async (doc: HealthDocument): Promise<boolean> => {
    try {
      await deleteHealthDocument(doc);
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      return true;
    } catch (error) {
      console.error("[v0] document delete failed", error);
      setSyncError(errorMessage(error, "Could not delete that document."));
      return false;
    }
  }, []);

  const openDocument = useCallback(
    async (doc: HealthDocument): Promise<{ url: string } | { error: string }> => {
      try {
        const url = await createDocumentSignedUrl(doc);
        return { url };
      } catch (error) {
        console.error("[v0] document open failed", error);
        return { error: errorMessage(error, "Could not open that document.") };
      }
    },
    [],
  );

  const updatePrefs = useCallback(
    async (patch: Partial<NotificationPrefs>): Promise<boolean> => {
      const next: NotificationPrefs = {
        ...prefs,
        ...patch,
        customReminders: patch.customReminders ?? prefs.customReminders,
      };
      if (userId) {
        try {
          await upsertPrefs(userId, next);
        } catch (error) {
          console.error("[v0] notification preferences save failed", error);
          setSyncError(errorMessage(error, "Could not save your notification preferences."));
          return false;
        }
      } else {
        saveLocalPrefs(next);
      }
      setPrefs(next);
      return true;
    },
    [prefs, userId],
  );

  const dismissNotification = useCallback((id: string) => {
    setDismissed((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-60);
      saveDismissedIds(next);
      return next;
    });
  }, []);

  const clearLocalState = useCallback(() => {
    setCheckins([]);
    setSymptoms([]);
    setDocuments([]);
    setPrefs({ ...DEFAULT_PREFS });
    setDismissed([]);
    setSyncError(null);
  }, []);

  const enableBrowserNotifications = useCallback(async (): Promise<boolean> => {
    if (typeof Notification === "undefined") return false;
    let permission = Notification.permission;
    if (permission === "default") permission = await Notification.requestPermission();
    if (permission !== "granted") return false;
    setBrowserNotifyEnabled(true);
    saveBrowserNotifyEnabled(true);
    return true;
  }, []);

  const disableBrowserNotifications = useCallback(() => {
    setBrowserNotifyEnabled(false);
    saveBrowserNotifyEnabled(false);
  }, []);

  const unusual = useMemo(() => {
    if (pattern.status === "insufficient") return [];
    return detectUnusualReadings(records, baseline, {
      sinceDate: addDays(todayIso(now), -2),
      limit: 8,
    });
  }, [records, baseline, pattern.status, now]);

  const notifications = useMemo(
    () =>
      buildSmartNotifications({
        prefs,
        checkins,
        pattern,
        unusual,
        dismissed,
        now,
      }),
    [prefs, checkins, pattern, unusual, dismissed, now],
  );

  // Mirror due nudges to the operating system when the user has opted in.
  const shownRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!browserNotifyEnabled) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    for (const item of notifications) {
      if (shownRef.current.has(item.id)) continue;
      shownRef.current.add(item.id);
      try {
        new Notification(item.title, { body: item.body, tag: item.id, icon: "/favicon.png" });
      } catch {
        // Some browsers only allow notifications from a service worker; the in-app list still shows it.
      }
    }
  }, [browserNotifyEnabled, notifications]);

  const value = useMemo<HealthContextValue>(
    () => ({
      ready,
      storageMode,
      syncing,
      syncError,
      clearSyncError: () => setSyncError(null),
      clearLocalState,
      checkins,
      symptoms,
      documents,
      prefs,
      notifications,
      browserNotifyEnabled,
      saveCheckin,
      removeCheckin,
      addSymptom,
      removeSymptom,
      uploadDocument,
      removeDocument,
      openDocument,
      updatePrefs,
      dismissNotification,
      enableBrowserNotifications,
      disableBrowserNotifications,
    }),
    [
      ready,
      storageMode,
      syncing,
      syncError,
      checkins,
      symptoms,
      documents,
      prefs,
      notifications,
      browserNotifyEnabled,
      clearLocalState,
      saveCheckin,
      removeCheckin,
      addSymptom,
      removeSymptom,
      uploadDocument,
      removeDocument,
      openDocument,
      updatePrefs,
      dismissNotification,
      enableBrowserNotifications,
      disableBrowserNotifications,
    ],
  );

  return <HealthContext.Provider value={value}>{children}</HealthContext.Provider>;
}

export function useHealth(): HealthContextValue {
  const context = useContext(HealthContext);
  if (!context) throw new Error("useHealth must be used inside HealthProvider");
  return context;
}
