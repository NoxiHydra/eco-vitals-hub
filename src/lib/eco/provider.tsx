import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/lib/auth/provider";

import { computeBaseline, sortRecords, type BaselineResult } from "./baseline";
import {
  deleteAidReports,
  deleteBmiRecords,
  deleteDailyRecords,
  pullAccountDataset,
  saveAidReport,
  saveBmiRecord,
  saveDailyRecord,
  seedAccountDataset,
} from "./cloud";
import { buildDemoDataset, type DemoStage } from "./demo";
import { buildTimeline, detectPattern, type PatternResult, type TimelinePoint } from "./patterns";
import {
  emptyDataset,
  loadDataset,
  loadDemoState,
  purgeLocalData as purgeDeviceData,
  saveDataset,
  saveDemoState,
} from "./storage";
import type { AidReport, BmiRecord, DailyRecord, EcoDataset } from "./types";

export type SyncStatus = "local" | "loading" | "synced" | "error";

interface EcoContextValue {
  hydrated: boolean;
  demoMode: boolean;
  demoStage: DemoStage;
  dataset: EcoDataset;
  records: DailyRecord[];
  baseline: BaselineResult;
  pattern: PatternResult;
  timeline: TimelinePoint[];
  /** Whether the local dataset is mirroring a signed-in account. */
  syncStatus: SyncStatus;
  /** True once the account dataset has been restored (or seeded) and writes can sync. */
  syncReady: boolean;
  retrySync: () => void;
  enableDemo: (stage?: DemoStage) => void;
  setDemoStage: (stage: DemoStage) => void;
  disableDemo: () => void;
  resetDemo: () => void;
  upsertRecord: (record: DailyRecord) => void;
  addBmi: (record: BmiRecord) => void;
  addAid: (report: AidReport) => void;
  clearRecords: () => void;
  clearBmi: () => void;
  clearAid: () => void;
  /** Wipes health data stored on this device after the account copy is deleted. */
  purgeLocalData: () => void;
}

const EcoContext = createContext<EcoContextValue | null>(null);

export function EcoDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [hydrated, setHydrated] = useState(false);
  const [userDataset, setUserDataset] = useState<EcoDataset>(emptyDataset);
  const [demoMode, setDemoMode] = useState(false);
  const [demoStage, setStage] = useState<DemoStage>("deviation");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [syncReady, setSyncReady] = useState(false);
  const [syncAttempt, setSyncAttempt] = useState(0);

  useEffect(() => {
    setUserDataset(loadDataset());
    const demo = loadDemoState();
    if (demo?.active) {
      setDemoMode(true);
      setStage((demo.stage as DemoStage) ?? "deviation");
    }
    setHydrated(true);
  }, []);

  // Restore the signed-in account's dataset, or seed a brand-new account with what
  // is already stored on this device.
  useEffect(() => {
    if (!hydrated) return;
    if (!userId) {
      setSyncReady(false);
      setSyncStatus("local");
      return;
    }
    let cancelled = false;
    setSyncReady(false);
    setSyncStatus("loading");
    void (async () => {
      try {
        const { dataset: cloud, initialized } = await pullAccountDataset(userId);
        if (cancelled) return;
        if (initialized) {
          setUserDataset(cloud);
          saveDataset(cloud);
        } else {
          const local = loadDataset();
          await seedAccountDataset(userId, local);
          if (cancelled) return;
          setUserDataset(local);
          saveDataset(local);
        }
        setSyncReady(true);
        setSyncStatus("synced");
      } catch (error) {
        console.error("[v0] account dataset restore failed", error);
        if (!cancelled) setSyncStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, userId, syncAttempt]);

  const persist = useCallback((next: EcoDataset) => {
    setUserDataset(next);
    saveDataset(next);
  }, []);

  const runCloudWrite = useCallback((task: () => Promise<void>) => {
    void task().then(
      () => setSyncStatus("synced"),
      (error: unknown) => {
        console.error("[v0] account sync write failed", error);
        setSyncStatus("error");
      },
    );
  }, []);

  const retrySync = useCallback(() => setSyncAttempt((attempt) => attempt + 1), []);

  const dataset = useMemo<EcoDataset>(
    () => (demoMode ? buildDemoDataset(demoStage) : userDataset),
    [demoMode, demoStage, userDataset],
  );

  const records = useMemo(() => sortRecords(dataset.records), [dataset.records]);
  const baseline = useMemo(() => computeBaseline(records), [records]);
  const pattern = useMemo(() => detectPattern(records, baseline), [records, baseline]);
  const timeline = useMemo(() => buildTimeline(records, baseline), [records, baseline]);

  const canSync = Boolean(userId) && syncReady;

  const value: EcoContextValue = {
    hydrated,
    demoMode,
    demoStage,
    dataset,
    records,
    baseline,
    pattern,
    timeline,
    syncStatus,
    syncReady,
    retrySync,
    enableDemo: (stage) => {
      const next = stage ?? "deviation";
      setDemoMode(true);
      setStage(next);
      saveDemoState({ active: true, stage: next });
    },
    setDemoStage: (stage) => {
      setStage(stage);
      saveDemoState({ active: true, stage });
    },
    disableDemo: () => {
      setDemoMode(false);
      saveDemoState({ active: false, stage: demoStage });
    },
    resetDemo: () => {
      setStage("baseline");
      setDemoMode(true);
      saveDemoState({ active: true, stage: "baseline" });
    },
    upsertRecord: (record) => {
      const rest = userDataset.records.filter((r) => r.date !== record.date);
      const existing = userDataset.records.find((r) => r.date === record.date);
      const merged = { ...existing, ...record };
      persist({
        ...userDataset,
        records: sortRecords([...rest, merged]),
      });
      if (userId && canSync) runCloudWrite(() => saveDailyRecord(userId, merged));
    },
    addBmi: (record) => {
      persist({ ...userDataset, bmi: [record, ...userDataset.bmi] });
      if (userId && canSync) runCloudWrite(() => saveBmiRecord(userId, record));
    },
    addAid: (report) => {
      persist({ ...userDataset, aid: [report, ...userDataset.aid] });
      if (userId && canSync) runCloudWrite(() => saveAidReport(userId, report));
    },
    clearRecords: () => {
      persist({ ...userDataset, records: [] });
      if (userId && canSync) runCloudWrite(() => deleteDailyRecords(userId));
    },
    clearBmi: () => {
      persist({ ...userDataset, bmi: [] });
      if (userId && canSync) runCloudWrite(() => deleteBmiRecords(userId));
    },
    clearAid: () => {
      persist({ ...userDataset, aid: [] });
      if (userId && canSync) runCloudWrite(() => deleteAidReports(userId));
    },
    purgeLocalData: () => {
      purgeDeviceData();
      setUserDataset(emptyDataset);
      setDemoMode(false);
      setStage("deviation");
      setSyncStatus(userId ? "synced" : "local");
    },
  };

  return <EcoContext.Provider value={value}>{children}</EcoContext.Provider>;
}

export function useEco() {
  const ctx = useContext(EcoContext);
  if (!ctx) throw new Error("useEco must be used inside EcoDataProvider");
  return ctx;
}
