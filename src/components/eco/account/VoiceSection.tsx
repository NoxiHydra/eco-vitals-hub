import { AlertCircle, Check, Loader2, Play, RotateCcw, Save, Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth/provider";
import { normalizeVoiceSelection, speak, stopSpeaking } from "@/lib/eco/speech";
import {
  DEFAULT_VOICE_SETTINGS,
  SPEECH_MESSAGES,
  VOICE_SPEED_LIMITS,
  sampleTextForLanguage,
  voiceSettingsEqual,
  type VoiceSettings,
} from "@/lib/eco/speech-settings";
import { useVoiceSettings } from "@/lib/eco/voice-settings-provider";
import { cn } from "@/lib/utils";

interface Notice {
  kind: "saved" | "error";
  text: string;
}

export function VoiceSection() {
  const { status } = useAuth();
  const { settings, catalog, catalogLoading, refreshCatalog, save, saving } = useVoiceSettings();
  const [draft, setDraft] = useState<VoiceSettings>(settings);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);

  const signedIn = status === "signed-in";
  const catalogAvailable = Boolean(
    catalog && catalog.configured && !catalog.error && catalog.voices.length > 0,
  );
  const languages = catalog?.languages ?? [];
  const voices = catalog?.voices ?? [];
  const languageVoices = voices.filter((voice) => voice.language === draft.language);
  const activeLanguageLabel =
    languages.find((language) => language.code === draft.language)?.label ?? "";

  const normalizedDefaults =
    catalog && catalogAvailable
      ? normalizeVoiceSelection({ ...DEFAULT_VOICE_SETTINGS }, catalog)
      : { ...DEFAULT_VOICE_SETTINGS };
  const atDefaults = voiceSettingsEqual(draft, normalizedDefaults);
  const dirty = !voiceSettingsEqual(draft, settings);

  // Follow account/device changes (sign-in adoption, save, reset).
  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  // Keep the selection inside the voices the provider actually reports.
  useEffect(() => {
    if (!catalog || !catalog.configured || catalog.voices.length === 0) return;
    setDraft((current) => {
      const next = normalizeVoiceSelection(current, catalog);
      return voiceSettingsEqual(next, current) ? current : next;
    });
  }, [catalog]);

  // Closing the account popup must never leave a test sample talking.
  useEffect(
    () => () => {
      stopSpeaking();
    },
    [],
  );

  function updateDraft(patch: Partial<VoiceSettings>) {
    setDraft((current) => ({ ...current, ...patch }));
    setNotice(null);
    setTestError("");
  }

  function handleLanguageChange(code: string) {
    const firstVoice = voices.find((voice) => voice.language === code);
    updateDraft({ language: code, voice: firstVoice?.id ?? "" });
  }

  function handleVoiceChange(id: string) {
    const voice = voices.find((option) => option.id === id);
    updateDraft(voice ? { voice: voice.id, language: voice.language } : { voice: id });
  }

  function toggleTest() {
    if (testing) {
      stopSpeaking();
      setTesting(false);
      return;
    }
    setTestError("");
    if (!catalogAvailable) {
      setTestError(SPEECH_MESSAGES["voice-unavailable"]);
      return;
    }
    const sample = sampleTextForLanguage(draft.language || "en");
    setTesting(true);
    speak(sample, {
      force: true,
      settings: draft,
      onStart: () => setTesting(true),
      onEnd: () => setTesting(false),
      onError: (message) => {
        setTestError(message);
        setTesting(false);
        toast.error(message, { id: "tts-error" });
      },
    });
  }

  async function handleSave() {
    setNotice(null);
    stopSpeaking();
    setTesting(false);
    const result = await save(draft);
    if (result.ok) {
      const text = signedIn ? "Saved to your account profile." : "Saved on this device.";
      setNotice({ kind: "saved", text });
      toast.success(text);
    } else {
      const message = result.message ?? "We couldn't save your voice preferences.";
      setNotice({ kind: "error", text: message });
      toast.error(message, { id: "tts-save-error" });
    }
  }

  async function handleReset() {
    setNotice(null);
    setTestError("");
    stopSpeaking();
    setTesting(false);
    const result = await save(normalizedDefaults);
    if (result.ok) {
      setNotice({ kind: "saved", text: "Voice preferences reset to defaults." });
      toast.success("Voice preferences reset to defaults.");
    } else {
      const message = result.message ?? "We couldn't reset your voice preferences.";
      setNotice({ kind: "error", text: message });
      toast.error(message, { id: "tts-save-error" });
    }
  }

  const sampleText = sampleTextForLanguage(draft.language || "en");

  return (
    <div className="flex flex-col gap-8">
      {catalog && !catalog.configured ? (
        <div
          role="status"
          className="rounded-2xl border border-status-change/40 bg-status-change-soft p-3.5"
        >
          <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <AlertCircle className="size-4 shrink-0 text-status-change" aria-hidden />
            Voice server not configured
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {catalog.message ?? SPEECH_MESSAGES["not-configured"]}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Your preferences below are still saved, and spoken replies start working as soon as the
            server has a voice provider.
          </p>
        </div>
      ) : catalog?.error ? (
        <div
          role="status"
          className="rounded-2xl border border-status-important/40 bg-status-important-soft p-3.5"
        >
          <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <AlertCircle className="size-4 shrink-0 text-status-important" aria-hidden />
            Voice server unreachable
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{catalog.error}</p>
          <button
            type="button"
            onClick={() => void refreshCatalog()}
            disabled={catalogLoading}
            className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/60 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60"
          >
            {catalogLoading ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <RotateCcw className="size-3.5" aria-hidden />
            )}
            Retry
          </button>
        </div>
      ) : null}

      <section aria-labelledby="voice-spoken-heading">
        <h3 id="voice-spoken-heading" className="text-sm font-semibold">
          Spoken replies
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          When this is on, Aurollis reads its answers aloud automatically in the AI assistant and
          Hands-Free Mode. The read-aloud button in the assistant always works either way.
        </p>
        <div className="mt-3 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card/40 p-3.5">
          <div className="min-w-0">
            <label htmlFor="voice-auto-speak" className="text-sm font-medium">
              Read answers aloud
            </label>
            <p
              id="voice-auto-speak-hint"
              className="mt-0.5 text-[11px] leading-snug text-muted-foreground"
            >
              Uses the voice, language and speed you pick below.
            </p>
          </div>
          <Switch
            id="voice-auto-speak"
            checked={draft.spokenEnabled}
            aria-describedby="voice-auto-speak-hint"
            onCheckedChange={(checked) => updateDraft({ spokenEnabled: checked })}
          />
        </div>
      </section>

      <section aria-labelledby="voice-picker-heading">
        <h3 id="voice-picker-heading" className="text-sm font-semibold">
          Voice
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Languages and voices come straight from the voice server that powers Aurollis — only what
          it actually supports is listed.
        </p>

        {catalogLoading && !catalog ? (
          <p className="mt-3 flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-3.5 text-xs text-muted-foreground">
            <Loader2 className="size-4 shrink-0 animate-spin text-primary" aria-hidden />
            Asking the voice server which voices it has…
          </p>
        ) : catalogAvailable ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="voice-language" className="text-sm font-medium">
                Language
              </label>
              <Select value={draft.language} onValueChange={handleLanguageChange}>
                <SelectTrigger
                  id="voice-language"
                  aria-describedby="voice-language-hint"
                  className="h-10 rounded-xl border-border bg-card/60"
                >
                  <SelectValue placeholder="Choose a language" />
                </SelectTrigger>
                <SelectContent>
                  {languages.map((language) => (
                    <SelectItem key={language.code} value={language.code}>
                      {language.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p
                id="voice-language-hint"
                className="text-[11px] leading-snug text-muted-foreground"
              >
                {languages.length} language{languages.length === 1 ? "" : "s"} reported by the voice
                server.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="voice-selection" className="text-sm font-medium">
                Voice
              </label>
              <Select value={draft.voice} onValueChange={handleVoiceChange}>
                <SelectTrigger
                  id="voice-selection"
                  aria-describedby="voice-selection-hint"
                  className="h-10 rounded-xl border-border bg-card/60"
                >
                  <SelectValue placeholder="Choose a voice" />
                </SelectTrigger>
                <SelectContent>
                  {languageVoices.map((voice) => (
                    <SelectItem key={voice.id} value={voice.id}>
                      {voice.label}
                      {voice.gender ? ` · ${voice.gender}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p
                id="voice-selection-hint"
                className="text-[11px] leading-snug text-muted-foreground"
              >
                {languageVoices.length} voice{languageVoices.length === 1 ? "" : "s"} available
                {activeLanguageLabel ? ` for ${activeLanguageLabel}` : ""}.
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-border bg-card/30 p-3.5 text-xs leading-relaxed text-muted-foreground">
            Voice and language choices appear here once the voice server is reachable. Your on/off
            and speed preferences still save.
          </p>
        )}

        {catalogAvailable && languages.length === 0 ? (
          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
            The voice server listed voices without language details, so only the voices it sent are
            shown.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="voice-speed-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="voice-speed-heading" className="text-sm font-semibold">
            Speaking speed
          </h3>
          <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] tabular-nums text-secondary-foreground">
            {draft.speed.toFixed(2)}×
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          1.00× is a natural pace. Lower reads calmer and slower, higher reads quicker.
        </p>
        <input
          id="voice-speed"
          type="range"
          className="glass-range mt-3"
          min={VOICE_SPEED_LIMITS.min}
          max={VOICE_SPEED_LIMITS.max}
          step={VOICE_SPEED_LIMITS.step}
          value={draft.speed}
          aria-label="Speaking speed"
          aria-valuetext={`${draft.speed.toFixed(2)} times normal speed`}
          onChange={(event) => updateDraft({ speed: Number(event.target.value) })}
        />
        <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-muted-foreground">
          <span>{VOICE_SPEED_LIMITS.min.toFixed(2)}× slower</span>
          <span>{VOICE_SPEED_LIMITS.max.toFixed(2)}× faster</span>
        </div>
      </section>

      <section aria-labelledby="voice-test-heading">
        <h3 id="voice-test-heading" className="text-sm font-semibold">
          Test voice
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Plays a real sample generated by the voice server with the selections above — even when
          automatic spoken replies are off.
        </p>
        <div className="mt-3 rounded-2xl border border-border bg-card/40 p-3.5">
          <p className="text-xs leading-relaxed text-foreground">“{sampleText}”</p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              size="sm"
              variant={testing ? "default" : "outline"}
              onClick={toggleTest}
              disabled={!catalogAvailable || saving}
              aria-label={testing ? "Stop voice test" : "Test voice"}
            >
              {testing ? (
                <Square className="size-3.5" aria-hidden />
              ) : (
                <Play className="size-3.5" aria-hidden />
              )}
              {testing ? "Stop sample" : "Play sample"}
            </Button>
            <span className="text-[11px] text-muted-foreground" aria-live="polite">
              {testing ? (
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="size-3.5 text-primary" aria-hidden />
                  Playing sample…
                </span>
              ) : !catalogAvailable ? (
                "Sample playback needs the voice server."
              ) : null}
            </span>
          </div>
          {testError ? (
            <p role="alert" className="mt-2.5 text-xs leading-relaxed text-destructive">
              {testError}
            </p>
          ) : null}
        </div>
      </section>

      <section aria-label="Save voice preferences" className="border-t border-border/70 pt-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            onClick={() => void handleSave()}
            disabled={!dirty || saving || catalogLoading}
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Save className="size-4" aria-hidden />
            )}
            Save preferences
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleReset()}
            disabled={saving || atDefaults}
          >
            <RotateCcw className="size-4" aria-hidden />
            Reset to defaults
          </Button>
          {notice ? (
            <p
              role="status"
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium",
                notice.kind === "error" ? "text-destructive" : "text-status-normal",
              )}
            >
              {notice.kind === "saved" ? <Check className="size-3.5" aria-hidden /> : null}
              {notice.text}
            </p>
          ) : null}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
          {signedIn
            ? "Saved to your account profile, so your voice follows you across devices."
            : "Saved on this device. Sign in to sync these preferences across devices."}
        </p>
      </section>
    </div>
  );
}
