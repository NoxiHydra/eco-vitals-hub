import { AudioLines, Loader2, Mic, MicOff, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAccountDialog } from "@/components/eco/AccountDialog";
import { buildAiContext } from "@/lib/eco/aiContext";
import { askAssistant } from "@/lib/eco/assistant.functions";
import { getDeviceId } from "@/lib/eco/emergency";
import { useEmergency } from "@/lib/eco/emergency-provider";
import { useHealth } from "@/lib/eco/health/provider";
import { useEco } from "@/lib/eco/provider";
import { speak, stopSpeaking } from "@/lib/eco/speech";
import { useVoiceSettings } from "@/lib/eco/voice-settings-provider";
import {
  isVoiceCaptureActive,
  looksLikeEmergency,
  onVoiceCaptureStart,
  primeAudioAnalysis,
  startVoiceCapture,
  transcribeBlob,
  voiceCaptureSupported,
  type VoiceCaptureHandle,
} from "@/lib/eco/voice";

type HandsFreeState =
  "idle" | "listening" | "transcribing" | "thinking" | "speaking" | "cooling" | "error";

const WAKE_NAMES =
  "aurollis|aurolis|auralis|aurelis|aurelius|aurora|auris|orolis|arolis|eurolis|oralis";
const WAKE_TARGETS = `(?:${WAKE_NAMES}|eco[\\s-]*vitals?|eco[\\s-]*vital|ecovitals?|echo[\\s-]*vitals?)`;
const WAKE_PATTERNS = [
  new RegExp(`\\b(?:hey|hi|ok|okay|yo)\\s+${WAKE_TARGETS}\\b`, "i"),
  new RegExp(`\\b${WAKE_NAMES}\\b`, "i"),
];
/** Same wake phrases, matched against the raw transcript so punctuation survives. */
const RAW_WAKE_PREFIX = new RegExp(
  `^.*?\\b(?:hey|hi|ok|okay|yo)[\\s,.;:!?\\-]+(?:${WAKE_NAMES}|eco[\\s-]*vitals?|eco[\\s-]*vital|ecovitals?|echo[\\s-]*vitals?)\\b|^.*?\\b(?:${WAKE_NAMES})\\b`,
  "i",
);

/** Remembers that the visitor opted into always-on wake listening. */
const ARMED_STORAGE_KEY = "ecovitals:handsfree-armed";

/** Spoken language hint sent to the Whisper STT endpoint. */
const STT_LANGUAGE = "en";
const GREETING = "Hi, I'm Aurollis. How can I help?";

/** Wake-check uploads allowed in a rolling minute — stays far under STT limits. */
const WAKE_CHECKS_PER_MINUTE = 6;
/** Ambient noise gate for wake windows: only real speech is uploaded. */
const WAKE_SPEECH_RMS = 0.022;
const WAKE_MIN_SPEECH_MS = 250;
/** Rate-limit pause for the assistant (requests per minute on the server). */
const ASSISTANT_COOLDOWN_MS = 15_000;

const RATE_LIMIT_HINT = /too many requests|very quickly|rate limit|cooling down/i;

function normalizeTranscript(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasWakeWord(normalized: string): boolean {
  return WAKE_PATTERNS.some((pattern) => pattern.test(normalized));
}

/** Drops the leading wake phrase, keeping the command's own wording. */
function extractCommand(text: string): string {
  return text
    .replace(RAW_WAKE_PREFIX, "")
    .replace(/^[\s,.;:!?\-—]+/, "")
    .trim();
}

const STATE_COPY: Record<Exclude<HandsFreeState, "idle">, string> = {
  listening: "Listening…",
  transcribing: "Transcribing…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  cooling: "Cooling down…",
  error: "Voice unavailable",
};

/**
 * Floating hands-free control available on every page. Hands-Free Mode records
 * one utterance at a time with MediaRecorder, transcribes it server-side
 * (Whisper) and answers with the existing AI assistant. When idle, a
 * speech-gated wake listener checks short windows for the wake phrase without
 * uploading silence, budgets its requests and backs off when rate limited.
 */
export function HandsFreeMic() {
  const { records, baseline, pattern, demoMode } = useEco();
  const { checkins, symptoms } = useHealth();
  const { activate, phase } = useEmergency();
  const { open: openAccountDialog } = useAccountDialog();
  const { settings: voiceSettings } = useVoiceSettings();
  const spokenEnabledRef = useRef(voiceSettings.spokenEnabled);
  spokenEnabledRef.current = voiceSettings.spokenEnabled;
  const [state, setState] = useState<HandsFreeState>("idle");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [supported, setSupported] = useState(true);
  /** Always-on wake listening stays armed across reloads once opted in. */
  const [armed, setArmed] = useState(false);
  /** Bumped to restart capture when the state alone doesn't change. */
  const [take, setTake] = useState(0);

  /** True while Hands-Free Mode is the active listener (commands go straight to AI). */
  const activeRef = useRef(false);
  const stateRef = useRef<HandsFreeState>("idle");
  stateRef.current = state;

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const activateRef = useRef(activate);
  activateRef.current = activate;

  /** Latest transcript router, so the ambient wake loop never uses a stale one. */
  const routeRef = useRef<(text: string) => void>(() => {});

  const ecoRef = useRef({ records, baseline, pattern, demoMode, checkins, symptoms });
  ecoRef.current = { records, baseline, pattern, demoMode, checkins, symptoms };

  const captureRef = useRef<VoiceCaptureHandle | null>(null);
  const wakeCaptureRef = useRef<VoiceCaptureHandle | null>(null);
  const wakeLoopRef = useRef(false);
  const wakeTimerRef = useRef<number | null>(null);
  /** Releases the ambient mic capture when a foreground voice capture starts. */
  const wakeYieldRef = useRef<() => void>(() => {});
  /** Timestamps of recent wake-check uploads (rolling minute budget). */
  const wakeChecksRef = useRef<number[]>([]);
  const wakeBackoffMsRef = useRef(0);
  const wakeBackoffUntilRef = useRef(0);
  /** Pause before re-opening the command microphone (rate limits). */
  const cooldownUntilRef = useRef(0);
  /** True while one AI request is in flight — prevents duplicate calls. */
  const processingRef = useRef(false);

  const stopWakeListener = useCallback(() => {
    wakeLoopRef.current = false;
    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    wakeCaptureRef.current?.cancel();
    wakeCaptureRef.current = null;
  }, []);

  const startWakeListener = useCallback(() => {
    if (!voiceCaptureSupported() || wakeLoopRef.current) return;
    if (stateRef.current !== "idle") return;
    if (document.visibilityState !== "visible") return;
    wakeLoopRef.current = true;

    const scheduleNext = (delayMs: number) => {
      if (!wakeLoopRef.current) return;
      if (wakeTimerRef.current !== null) window.clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = window.setTimeout(
        () => {
          wakeTimerRef.current = null;
          void listen();
        },
        Math.max(120, delayMs),
      );
    };

    wakeYieldRef.current = () => {
      if (!wakeLoopRef.current) return;
      wakeCaptureRef.current?.cancel();
      wakeCaptureRef.current = null;
      scheduleNext(900);
    };

    async function listen(): Promise<void> {
      if (!wakeLoopRef.current || stateRef.current !== "idle") return;
      if (document.visibilityState !== "visible") return;
      // Another surface (assistant dictation, SOS, command capture) owns the mic.
      if (isVoiceCaptureActive()) {
        scheduleNext(600);
        return;
      }
      const now = Date.now();
      const backoffWait = wakeBackoffUntilRef.current - now;
      if (backoffWait > 0) {
        scheduleNext(backoffWait);
        return;
      }
      wakeChecksRef.current = wakeChecksRef.current.filter((at) => now - at < 60_000);
      if (wakeChecksRef.current.length >= WAKE_CHECKS_PER_MINUTE) {
        const oldest = wakeChecksRef.current[0] ?? now;
        scheduleNext(60_000 - (now - oldest) + 500);
        return;
      }

      const handle = await startVoiceCapture({
        background: true,
        silenceMs: 700,
        noSpeechMs: 6000,
        maxDurationMs: 8000,
        speechRmsThreshold: WAKE_SPEECH_RMS,
        minSpeechMs: WAKE_MIN_SPEECH_MS,
        onAudio: (blob) => {
          wakeCaptureRef.current = null;
          if (!wakeLoopRef.current) return;
          wakeChecksRef.current.push(Date.now());
          void transcribeBlob(blob, STT_LANGUAGE).then((outcome) => {
            if (!wakeLoopRef.current) return;
            if (!outcome.ok) {
              if (outcome.code === "rate-limited") {
                // Back off exponentially instead of hammering the endpoint.
                const next = Math.min(
                  90_000,
                  Math.max(
                    outcome.retryAfterMs ?? 0,
                    wakeBackoffMsRef.current ? wakeBackoffMsRef.current * 2 : 15_000,
                  ),
                );
                wakeBackoffMsRef.current = next;
                wakeBackoffUntilRef.current = Date.now() + next;
                scheduleNext(next);
                return;
              }
              if (outcome.code === "not-configured") {
                wakeLoopRef.current = false;
                return;
              }
              scheduleNext(4_000);
              return;
            }

            wakeBackoffMsRef.current = 0;
            wakeBackoffUntilRef.current = 0;
            const normalized = normalizeTranscript(outcome.transcript);
            if (!hasWakeWord(normalized)) {
              scheduleNext(120);
              return;
            }

            // Wake phrase heard — end the ambient loop and take the mic.
            wakeLoopRef.current = false;
            activeRef.current = true;
            setHeard(outcome.transcript.trim());
            setReply("");
            setErrorMessage("");
            const command = extractCommand(outcome.transcript);
            if (command.length > 1) {
              // Route through the same path as an armed command so phrases like
              // "Hey Aurollis, I need help" still open Emergency Mode.
              routeRef.current(outcome.transcript);
              return;
            }
            if (spokenEnabledRef.current) {
              setState("speaking");
              speak(GREETING, {
                onStart: () => setState("speaking"),
                onEnd: () =>
                  setState((current) => (current === "speaking" ? "listening" : current)),
                onError: (message) => toast.error(message, { id: "tts-error" }),
              });
            } else {
              // Spoken replies are switched off — stay silent and keep listening.
              setState("listening");
            }
          });
        },
        onEmpty: () => {
          // Silence or brief noise — nothing was uploaded. Listen again.
          wakeCaptureRef.current = null;
          scheduleNext(150);
        },
        onError: (code) => {
          wakeCaptureRef.current = null;
          if (code === "permission-denied" || code === "no-microphone" || code === "unsupported") {
            // Stay quiet until the user explicitly turns Hands-Free Mode on.
            wakeLoopRef.current = false;
            return;
          }
          scheduleNext(4_000);
        },
      });
      if (!wakeLoopRef.current) {
        handle?.cancel();
        return;
      }
      wakeCaptureRef.current = handle;
    }

    void listen();
  }, []);

  useEffect(() => {
    setSupported(voiceCaptureSupported());
  }, []);

  // Always-on wake listening arms itself after the first explicit opt-in (the
  // mic button) or whenever microphone permission is already granted, so
  // returning visitors are heard right away without a surprise permission
  // prompt on a fresh visit.
  useEffect(() => {
    let cancelled = false;
    let stored = false;
    try {
      stored = localStorage.getItem(ARMED_STORAGE_KEY) === "1";
    } catch {
      stored = false;
    }
    if (stored) {
      setArmed(true);
      return;
    }
    const permissions = navigator.permissions as Permissions | undefined;
    if (permissions && typeof permissions.query === "function") {
      permissions
        .query({ name: "microphone" as PermissionName })
        .then((status) => {
          if (!cancelled && status.state === "granted") setArmed(true);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // Ambient wake listening runs only while idle, armed and visible, and pauses
  // whenever another capture holds the microphone.
  useEffect(() => {
    if (state !== "idle" || !armed) return;
    startWakeListener();
    const offCaptureStart = onVoiceCaptureStart(() => wakeYieldRef.current());
    const onVisibility = () => {
      if (document.visibilityState === "visible") startWakeListener();
      else stopWakeListener();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      offCaptureStart();
      stopWakeListener();
    };
  }, [state, armed, startWakeListener, stopWakeListener]);

  const ask = useCallback(async (command: string) => {
    if (processingRef.current) return;
    processingRef.current = true;
    stopSpeaking();
    setState("thinking");
    const ctx = ecoRef.current;
    try {
      const result = await askAssistant({
        data: {
          context: buildAiContext(ctx),
          clientKey: getDeviceId(),
          messages: [{ role: "user" as const, content: command }],
        },
      });
      if (!activeRef.current) return;
      if (result.error) {
        setReply(result.error);
        if (RATE_LIMIT_HINT.test(result.error)) {
          // Server-side budget hit — pause briefly, then listen again.
          cooldownUntilRef.current = Date.now() + ASSISTANT_COOLDOWN_MS;
          setState("cooling");
        } else {
          toast.error(result.error);
          setState("listening");
        }
        return;
      }
      const text = result.reply?.trim() ?? "";
      if (!text) {
        setState("listening");
        return;
      }
      setReply(text);
      if (spokenEnabledRef.current) {
        setState("speaking");
        speak(text, {
          onStart: () => setState("speaking"),
          onEnd: () => setState((current) => (current === "speaking" ? "listening" : current)),
          onError: (message) => toast.error(message, { id: "tts-error" }),
        });
      } else {
        // Spoken replies are switched off — show the answer, then listen again.
        setState("listening");
      }
    } catch {
      if (!activeRef.current) return;
      const message = "Aurollis AI is temporarily unavailable.";
      setReply(message);
      toast.error(message);
      setState("listening");
    } finally {
      processingRef.current = false;
    }
  }, []);

  const askRef = useRef(ask);
  askRef.current = ask;

  /** Routes one finished transcript: emergency first, then the command. */
  function routeTranscript(text: string) {
    if (looksLikeEmergency(text)) {
      if (phaseRef.current === "idle") {
        void activateRef.current("handsfree", `Hands-Free trigger: "${text}"`);
      }
      setState("listening");
      return;
    }

    // Hands-Free Mode is armed explicitly: every utterance is a command, with
    // or without the wake phrase.
    const command = hasWakeWord(normalizeTranscript(text)) ? extractCommand(text) : text.trim();
    if (!command) {
      // Wake phrase alone — stay listening for the actual question.
      setState("listening");
      return;
    }
    void askRef.current(command);
  }

  routeRef.current = routeTranscript;

  /** One recorded utterance → server transcription → transcript routing. */
  async function handleAudio(blob: Blob) {
    setState("transcribing");
    const outcome = await transcribeBlob(blob, STT_LANGUAGE);
    if (!activeRef.current) return;
    if (!outcome.ok) {
      if (outcome.code === "rate-limited") {
        // Not an error the user must fix: pause, then listen again on our own.
        cooldownUntilRef.current =
          Date.now() + Math.min(60_000, Math.max(6_000, outcome.retryAfterMs ?? 0));
        setErrorMessage("");
        setState("cooling");
        return;
      }
      setErrorMessage(outcome.error);
      toast.error(outcome.error);
      setState("error");
      return;
    }
    const text = outcome.transcript;
    if (!text) {
      setState("listening");
      return;
    }
    setHeard(text);
    routeTranscript(text);
  }

  const handleAudioRef = useRef(handleAudio);
  handleAudioRef.current = handleAudio;

  // Capture runs exactly while state === "listening" (Hands-Free Mode on).
  // `take` restarts capture after a quiet/no-speech recording.
  useEffect(() => {
    if (state !== "listening") return;
    let disposed = false;
    let handle: VoiceCaptureHandle | null = null;
    let onVisible: (() => void) | null = null;

    const begin = async () => {
      if (disposed) return;
      if (document.visibilityState !== "visible") {
        // Don't hold the mic while the tab is hidden; resume when it returns.
        onVisible = () => {
          if (document.visibilityState !== "visible" || !onVisible) return;
          document.removeEventListener("visibilitychange", onVisible);
          onVisible = null;
          void begin();
        };
        document.addEventListener("visibilitychange", onVisible);
        return;
      }
      const h = await startVoiceCapture({
        onAudio: (blob) => {
          if (!disposed) void handleAudioRef.current(blob);
        },
        onEmpty: () => {
          // Silence or accidental mic noise — never sent anywhere. Keep listening.
          if (!disposed) setTake((current) => current + 1);
        },
        onError: (code, message) => {
          if (disposed) return;
          if (code === "permission-denied" || code === "no-microphone" || code === "unsupported") {
            toast.error(message);
            setErrorMessage(message);
            setState("error");
          } else {
            setTake((current) => current + 1);
          }
        },
      });
      if (disposed) {
        h?.cancel();
        return;
      }
      handle = h;
      captureRef.current = h;
    };

    void begin();

    return () => {
      disposed = true;
      if (onVisible) document.removeEventListener("visibilitychange", onVisible);
      captureRef.current = null;
      handle?.cancel();
    };
  }, [state, take]);

  // After a rate-limit pause, resume listening automatically.
  useEffect(() => {
    if (state !== "cooling") return;
    const wait = Math.max(1_000, cooldownUntilRef.current - Date.now());
    const timer = window.setTimeout(() => {
      if (!activeRef.current) return;
      setState((current) => (current === "cooling" ? "listening" : current));
    }, wait);
    return () => window.clearTimeout(timer);
  }, [state]);

  function enable() {
    stopWakeListener();
    // This click is a user gesture: unlock the audio analyser for this and
    // future wake windows.
    primeAudioAnalysis();
    if (!voiceCaptureSupported()) {
      const message =
        "Voice recognition isn't supported in this browser. Please use a supported browser or type your message instead.";
      setErrorMessage(message);
      setState("error");
      toast.error(message);
      return;
    }
    // Remember the opt-in so always-on wake listening resumes on later visits.
    try {
      localStorage.setItem(ARMED_STORAGE_KEY, "1");
    } catch {
      /* storage blocked — still armed for this session */
    }
    setArmed(true);
    setHeard("");
    setReply("");
    setErrorMessage("");
    activeRef.current = true;
    setState("listening");
    toast.success("Hands-Free Mode on — just speak your question.");
  }

  function disable() {
    activeRef.current = false;
    captureRef.current?.cancel();
    captureRef.current = null;
    stopSpeaking();
    processingRef.current = false;
    setState("idle");
    setHeard("");
    setReply("");
    setErrorMessage("");
    toast.success("Hands-Free Mode off.");
  }

  function haltSpeech() {
    stopSpeaking();
    setState((current) => (current === "speaking" ? "listening" : current));
  }

  const active = state !== "idle";
  const busy = state === "thinking" || state === "transcribing" || state === "cooling";

  return (
    <div className="fixed bottom-[calc(9.75rem+env(safe-area-inset-bottom,0px))] right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col items-end gap-3 print:hidden md:bottom-28 md:right-6">
      {active ? (
        <div className="glass-strong w-[min(22rem,calc(100vw-2rem))] !rounded-2xl p-5 text-center text-sm text-card-foreground">
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 flex-1 items-center justify-center gap-2 font-semibold">
              {busy ? (
                <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
              ) : state === "speaking" ? (
                <Volume2 className="size-4 text-primary" aria-hidden />
              ) : state === "error" ? (
                <MicOff className="size-4 text-destructive" aria-hidden />
              ) : (
                <span className="relative grid size-4 place-items-center">
                  <span className="absolute size-3 animate-ping rounded-full bg-primary/60" />
                  <span className="size-2 rounded-full bg-primary" />
                </span>
              )}
              {STATE_COPY[state]}
            </span>
            <span className="flex items-center gap-1">
              {state === "speaking" ? (
                <button
                  type="button"
                  onClick={haltSpeech}
                  aria-label="Stop speaking"
                  className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <VolumeX className="size-4" aria-hidden />
                </button>
              ) : null}
              {state === "error" ? (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    activeRef.current = true;
                    setState("listening");
                  }}
                  aria-label="Retry voice input"
                  className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <RotateCcw className="size-4" aria-hidden />
                </button>
              ) : null}
              <button
                type="button"
                onClick={disable}
                aria-label="Exit Hands-Free Mode"
                className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </span>
          </div>

          {heard ? (
            <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">Heard: “{heard}”</p>
          ) : null}
          {state === "cooling" ? (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Pausing for a moment after a burst of voice requests — I&apos;ll start listening again
              on my own.
            </p>
          ) : null}
          {state === "error" && errorMessage ? (
            <p className="mt-2 text-xs leading-relaxed text-destructive">{errorMessage}</p>
          ) : null}
          {reply ? (
            <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-foreground">{reply}</p>
          ) : null}
          <p className="mt-3 text-[0.7rem] leading-relaxed text-muted-foreground">
            Say “Aurollis, I need help” to open Emergency Mode.
          </p>
          <button
            type="button"
            onClick={() => openAccountDialog("voice")}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[0.7rem] font-medium text-primary underline-offset-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <AudioLines className="size-3.5" aria-hidden />
            Voice &amp; speech settings
          </button>
        </div>
      ) : null}

      <button
        type="button"
        onClick={active ? disable : enable}
        aria-pressed={active}
        aria-label={active ? "Disable Hands-Free Mode" : "Enable Hands-Free Mode"}
        title={
          supported
            ? active
              ? "Hands-Free Mode is on"
              : "Wake-word listening is on — say Hey Aurollis"
            : "Voice is unavailable in this browser"
        }
        className={`fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom,0px))] right-4 grid size-14 place-items-center rounded-full shadow-lift transition-transform hover:-translate-y-0.5 md:bottom-6 md:right-6 ${
          active ? "bg-primary text-primary-foreground" : "glass-strong text-primary"
        }`}
      >
        {active || supported ? (
          <Mic className="size-6" aria-hidden />
        ) : (
          <MicOff className="size-6" aria-hidden />
        )}
      </button>
    </div>
  );
}
