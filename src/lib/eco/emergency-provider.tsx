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
import { toast } from "sonner";

import { EmergencyOverlay } from "@/components/eco/EmergencyOverlay";
import {
  createEmergencyRecord,
  requestLocation,
  updateEmergencyRecord,
  type EmergencyRecord,
  type EmergencySource,
  type GeoFix,
} from "./emergency";
import { useEco } from "./provider";
import { looksLikeEmergency, speechRecognitionSupported, startRecognition } from "./voice";
import { onWatchSos } from "./watchBridge";

export type EmergencyPhase = "idle" | "activating" | "active";

interface EmergencyContextValue {
  phase: EmergencyPhase;
  record: EmergencyRecord | null;
  fix: GeoFix | null;
  locationNote: string | null;
  saveError: string | null;
  source: EmergencySource | null;
  activate: (source: EmergencySource, notes?: string) => Promise<void>;
  cancel: () => Promise<void>;
  retryLocation: () => Promise<void>;
  /** Always-on voice SOS listener (opt-in). */
  sentinelOn: boolean;
  sentinelSupported: boolean;
  toggleSentinel: () => void;
  lastHeard: string;
  healthSnapshot: Record<string, unknown>;
}

const EmergencyContext = createContext<EmergencyContextValue | null>(null);

export function EmergencyProvider({ children }: { children: ReactNode }) {
  const { records, baseline, pattern, demoMode } = useEco();
  const [phase, setPhase] = useState<EmergencyPhase>("idle");
  const [record, setRecord] = useState<EmergencyRecord | null>(null);
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [source, setSource] = useState<EmergencySource | null>(null);
  const [sentinelOn, setSentinelOn] = useState(false);
  const [sentinelSupported, setSentinelSupported] = useState(false);
  const [lastHeard, setLastHeard] = useState("");
  const phaseRef = useRef<EmergencyPhase>("idle");
  phaseRef.current = phase;

  useEffect(() => {
    setSentinelSupported(speechRecognitionSupported());
  }, []);

  const healthSnapshot = useMemo<Record<string, unknown>>(() => {
    const latest = records.at(-1);
    return {
      demoMode,
      daysLogged: records.length,
      patternStatus: pattern.status,
      patternHeadline: pattern.headline,
      patternStrength: pattern.strength,
      latestDay: latest
        ? {
            date: latest.date,
            sleepHours: latest.sleepHours ?? null,
            steps: latest.steps ?? null,
            waterMl: latest.waterMl ?? null,
            restingHr: latest.restingHr ?? null,
          }
        : null,
      deviations: Object.entries(baseline.metrics).map(([key, metric]) => ({
        metric: key,
        baseline: metric ? Number(metric.baseline.toFixed(2)) : null,
        recent: metric ? Number(metric.recent.toFixed(2)) : null,
        deviationPct: metric ? Number(metric.deviationPct.toFixed(1)) : null,
      })),
    };
  }, [records, baseline, pattern, demoMode]);

  const activate = useCallback(
    async (nextSource: EmergencySource, notes?: string) => {
      if (phaseRef.current !== "idle") return;
      phaseRef.current = "activating";
      setPhase("activating");
      setSource(nextSource);
      setSaveError(null);
      setLocationNote(null);
      setFix(null);

      const located = await requestLocation();
      const gotFix = located.ok ? located.fix : null;
      if (located.ok) setFix(located.fix);
      else setLocationNote(located.reason);

      const { record: created, error } = await createEmergencyRecord({
        source: nextSource,
        fix: gotFix,
        healthSnapshot,
        notes: notes ?? null ?? undefined,
        simulated: demoMode,
      });
      if (error) setSaveError(error);
      setRecord(created);
      phaseRef.current = "active";
      setPhase("active");
    },
    [healthSnapshot, demoMode],
  );

  const retryLocation = useCallback(async () => {
    const located = await requestLocation();
    if (!located.ok) {
      setLocationNote(located.reason);
      return;
    }
    setFix(located.fix);
    setLocationNote(null);
    if (record) {
      await updateEmergencyRecord(record.id, {
        latitude: located.fix.lat,
        longitude: located.fix.lon,
        location_accuracy_m: located.fix.accuracy,
        location_label: located.fix.label,
      });
    }
  }, [record]);

  const cancel = useCallback(async () => {
    if (record) {
      const { error } = await updateEmergencyRecord(record.id, { status: "cancelled" });
      if (error) toast.error("The record could not be updated — try again.");
      else toast.success("Emergency cancelled. The record is marked cancelled.");
    }
    phaseRef.current = "idle";
    setPhase("idle");
    setRecord(null);
    setFix(null);
    setLocationNote(null);
    setSaveError(null);
    setSource(null);
  }, [record]);

  // Watch SOS → the same Emergency Mode flow.
  useEffect(
    () =>
      onWatchSos(() => {
        void activate("watch");
      }),
    [activate],
  );

  // Opt-in voice sentinel: listens for an emergency phrase anywhere in the app.
  useEffect(() => {
    if (!sentinelOn) return;
    const handle = startRecognition({
      continuous: true,
      onResult: ({ transcript, isFinal }) => {
        setLastHeard(transcript);
        if (!isFinal) return;
        if (looksLikeEmergency(transcript) && phaseRef.current === "idle") {
          void activate("voice", `Voice trigger: "${transcript.trim()}"`);
        }
      },
      onError: (message) => {
        toast.error(message);
        setSentinelOn(false);
      },
      onEnd: () => {
        setSentinelOn(false);
      },
    });
    if (!handle) {
      toast.error("Voice recognition is not supported in this browser.");
      setSentinelOn(false);
      return;
    }
    return () => handle.stop();
  }, [sentinelOn, activate]);

  const toggleSentinel = useCallback(() => {
    setSentinelOn((prev) => {
      if (!prev && !speechRecognitionSupported()) {
        toast.error("Voice recognition is not supported in this browser.");
        return false;
      }
      if (!prev) toast.success('Voice SOS is listening. Say "EcoVitals, I need help".');
      setLastHeard("");
      return !prev;
    });
  }, []);

  const value: EmergencyContextValue = {
    phase,
    record,
    fix,
    locationNote,
    saveError,
    source,
    activate,
    cancel,
    retryLocation,
    sentinelOn,
    sentinelSupported,
    toggleSentinel,
    lastHeard,
    healthSnapshot,
  };

  return (
    <EmergencyContext.Provider value={value}>
      {children}
      <EmergencyOverlay />
    </EmergencyContext.Provider>
  );
}

export function useEmergency(): EmergencyContextValue {
  const ctx = useContext(EmergencyContext);
  if (!ctx) throw new Error("useEmergency must be used inside EmergencyProvider");
  return ctx;
}