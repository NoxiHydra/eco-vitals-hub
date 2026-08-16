import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { computeBaseline, sortRecords, type BaselineResult } from "./baseline";
import { buildDemoDataset, type DemoStage } from "./demo";
import { buildTimeline, detectPattern, type PatternResult, type TimelinePoint } from "./patterns";
import {
  emptyDataset,
  loadDataset,
  loadDemoState,
  saveDataset,
  saveDemoState,
} from "./storage";
import type { AidReport, BmiRecord, DailyRecord, EcoDataset } from "./types";

interface EcoContextValue {
  hydrated: boolean;
  demoMode: boolean;
  demoStage: DemoStage;
  dataset: EcoDataset;
  records: DailyRecord[];
  baseline: BaselineResult;
  pattern: PatternResult;
  timeline: TimelinePoint[];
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
}

const EcoContext = createContext<EcoContextValue | null>(null);

export function EcoDataProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [userDataset, setUserDataset] = useState<EcoDataset>(emptyDataset);
  const [demoMode, setDemoMode] = useState(false);
  const [demoStage, setStage] = useState<DemoStage>("deviation");

  useEffect(() => {
    setUserDataset(loadDataset());
    const demo = loadDemoState();
    if (demo?.active) {
      setDemoMode(true);
      setStage((demo.stage as DemoStage) ?? "deviation");
    }
    setHydrated(true);
  }, []);

  const persist = useCallback((next: EcoDataset) => {
    setUserDataset(next);
    saveDataset(next);
  }, []);

  const dataset = useMemo<EcoDataset>(
    () => (demoMode ? buildDemoDataset(demoStage) : userDataset),
    [demoMode, demoStage, userDataset],
  );

  const records = useMemo(() => sortRecords(dataset.records), [dataset.records]);
  const baseline = useMemo(() => computeBaseline(records), [records]);
  const pattern = useMemo(() => detectPattern(records, baseline), [records, baseline]);
  const timeline = useMemo(() => buildTimeline(records, baseline), [records, baseline]);

  const value: EcoContextValue = {
    hydrated,
    demoMode,
    demoStage,
    dataset,
    records,
    baseline,
    pattern,
    timeline,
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
      persist({
        ...userDataset,
        records: sortRecords([...rest, { ...existing, ...record }]),
      });
    },
    addBmi: (record) => persist({ ...userDataset, bmi: [record, ...userDataset.bmi] }),
    addAid: (report) => persist({ ...userDataset, aid: [report, ...userDataset.aid] }),
    clearRecords: () => persist({ ...userDataset, records: [] }),
    clearBmi: () => persist({ ...userDataset, bmi: [] }),
    clearAid: () => persist({ ...userDataset, aid: [] }),
  };

  return <EcoContext.Provider value={value}>{children}</EcoContext.Provider>;
}

export function useEco() {
  const ctx = useContext(EcoContext);
  if (!ctx) throw new Error("useEco must be used inside EcoDataProvider");
  return ctx;
}