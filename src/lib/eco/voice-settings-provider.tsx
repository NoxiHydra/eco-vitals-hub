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
import {
  loadVoiceCatalog,
  readStoredVoiceSettings,
  saveStoredVoiceSettings,
  setActiveVoiceSettings,
  type VoiceCatalogResult,
} from "./speech";
import {
  DEFAULT_VOICE_SETTINGS,
  sanitizeVoiceSettings,
  type VoiceSettings,
} from "./speech-settings";

interface SaveResult {
  ok: boolean;
  message?: string;
}

interface VoiceSettingsContextValue {
  settings: VoiceSettings;
  catalog: VoiceCatalogResult | null;
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;
  /** Saves to the account profile when signed in; always applies on this device. */
  save: (next: VoiceSettings) => Promise<SaveResult>;
  saving: boolean;
}

const VoiceSettingsContext = createContext<VoiceSettingsContextValue | null>(null);

export function VoiceSettingsProvider({ children }: { children: ReactNode }) {
  const { status, profile, updateProfile } = useAuth();
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_VOICE_SETTINGS);
  const [catalog, setCatalog] = useState<VoiceCatalogResult | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  /** Account whose saved voice settings were already adopted this session. */
  const adoptedProfileRef = useRef<string | null>(null);

  // Start from the device copy so settings apply immediately, then fetch the
  // provider's voice + language list.
  useEffect(() => {
    const stored = readStoredVoiceSettings();
    setSettings(stored);
    setActiveVoiceSettings(stored);

    let cancelled = false;
    setCatalogLoading(true);
    void loadVoiceCatalog().then((result) => {
      if (cancelled) return;
      setCatalog(result);
      setCatalogLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the playback engine in sync with whatever settings are current.
  useEffect(() => {
    setActiveVoiceSettings(settings);
  }, [settings]);

  // Once per signed-in account, adopt the voice settings saved on its profile.
  useEffect(() => {
    const profileId = profile?.id ?? null;
    if (status !== "signed-in" || !profileId) {
      adoptedProfileRef.current = null;
      return;
    }
    if (adoptedProfileRef.current === profileId) return;
    adoptedProfileRef.current = profileId;

    const saved = profile?.voiceSettings;
    if (!saved) return;
    const clean = sanitizeVoiceSettings(saved);
    setSettings(clean);
    saveStoredVoiceSettings(clean);
    setActiveVoiceSettings(clean);
  }, [status, profile]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    const result = await loadVoiceCatalog({ refresh: true });
    setCatalog(result);
    setCatalogLoading(false);
  }, []);

  const persist = useCallback(
    async (next: VoiceSettings): Promise<SaveResult> => {
      const clean = sanitizeVoiceSettings(next);
      setSettings(clean);
      saveStoredVoiceSettings(clean);
      setActiveVoiceSettings(clean);

      if (status !== "signed-in") return { ok: true };

      setSaving(true);
      try {
        const result = await updateProfile({ voiceSettings: clean });
        return result.ok
          ? { ok: true }
          : {
              ok: false,
              message: result.message ?? "We couldn't save your voice settings.",
            };
      } finally {
        setSaving(false);
      }
    },
    [status, updateProfile],
  );

  const value = useMemo<VoiceSettingsContextValue>(
    () => ({ settings, catalog, catalogLoading, refreshCatalog, save: persist, saving }),
    [settings, catalog, catalogLoading, refreshCatalog, persist, saving],
  );

  return <VoiceSettingsContext.Provider value={value}>{children}</VoiceSettingsContext.Provider>;
}

export function useVoiceSettings(): VoiceSettingsContextValue {
  const ctx = useContext(VoiceSettingsContext);
  if (!ctx) throw new Error("useVoiceSettings must be used inside VoiceSettingsProvider");
  return ctx;
}
