import { Loader2, Mic, MicOff, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { buildAiContext } from "@/lib/eco/aiContext";
import { askAssistant } from "@/lib/eco/assistant.functions";
import { getDeviceId } from "@/lib/eco/emergency";
import { useEmergency } from "@/lib/eco/emergency-provider";
import { useEco } from "@/lib/eco/provider";
import {
  looksLikeEmergency,
  speak,
  startVoiceCapture,
  stopSpeaking,
  transcribeBlob,
  voiceCaptureSupported,
  type VoiceCaptureHandle,
} from "@/lib/eco/voice";

type HandsFreeState =
  "idle" | "initializing" | "listening" | "transcribing" | "thinking" | "speaking" | "error";

const WAKE_PATTERNS = [/\b(?:hey|hi)\s+(?:aurollis|eco\s*-?\s*vitals)\b/i];

/** Spoken language hint sent to the Whisper STT endpoint. */
const STT_LANGUAGE = "en";

function normalizeTranscript(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasWakeWord(text: string): boolean {
  return WAKE_PATTERNS.some((p) => p.test(normalizeTranscript(text)));
}

/** Returns the text following the first wake-word occurrence, or "". */
function textAfterWakeWord(text: string): string {
  return normalizeTranscript(text)
    .replace(/^.*?\b(?:hey|hi)\s+(?:aurollis|eco\s*-?\s*vitals)\b\s*/, "")
    .trim();
}

const STATE_COPY: Record<Exclude<HandsFreeState, "idle">, string> = {
  initializing: "Initializing Hands-Free Mode…",
  listening: "Listening…",
  transcribing: "Transcribing…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  error: "Voice unavailable",
};

/**
 * Floating hands-free control available on every page. Tap to enable, then
 * speak — utterances are recorded with MediaRecorder, transcribed server-side
 * (Whisper), and answered by the existing AI assistant. An emergency phrase
 * opens Emergency Mode and logs a record.
 */
export function HandsFreeMic() {
  const { records, baseline, pattern, demoMode } = useEco();
  const { activate, phase } = useEmergency();
  const [state, setState] = useState<HandsFreeState>("idle");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [supported, setSupported] = useState(true);
  /** Bumped to restart capture when the state alone doesn't change. */
  const [take, setTake] = useState(0);
  const [waitingForWake, setWaitingForWake] = useState(false);

  const armedRef = useRef(false);
  const stateRef = useRef<HandsFreeState>("idle");
  stateRef.current = state;

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const activateRef = useRef(activate);
  activateRef.current = activate;

  const ecoRef = useRef({ records, baseline, pattern, demoMode });
  ecoRef.current = { records, baseline, pattern, demoMode };

  const captureRef = useRef<VoiceCaptureHandle | null>(null);
  const wakeCaptureRef = useRef<VoiceCaptureHandle | null>(null);
  const wakeLoopRef = useRef(false);
  const initializingTimerRef = useRef<number | null>(null);

  const stopWakeListener = useCallback(() => {
    wakeLoopRef.current = false;
    wakeCaptureRef.current?.cancel();
    wakeCaptureRef.current = null;
    if (initializingTimerRef.current !== null) {
      window.clearTimeout(initializingTimerRef.current);
      initializingTimerRef.current = null;
    }
  }, []);

  const startWakeListener = useCallback(() => {
    if (!voiceCaptureSupported() || wakeLoopRef.current || stateRef.current !== "idle") return;
    wakeLoopRef.current = true;
    const listen = async () => {
      if (!wakeLoopRef.current || stateRef.current !== "idle") return;
      const handle = await startVoiceCapture({
        silenceMs: 900,
        noSpeechMs: 3500,
        maxDurationMs: 5000,
        onAudio: (blob) => {
          wakeCaptureRef.current = null;
          void transcribeBlob(blob, STT_LANGUAGE).then((outcome) => {
            if (!wakeLoopRef.current) return;
            if (outcome.ok && hasWakeWord(outcome.transcript)) {
              wakeLoopRef.current = false;
              armedRef.current = true;
              setHeard("");
              setReply("");
              setErrorMessage("");
              setState("initializing");
              speak("Hi, I’m Aurollis. How can I help?");
              initializingTimerRef.current = window.setTimeout(() => {
                initializingTimerRef.current = null;
                if (stateRef.current === "initializing") setState("listening");
              }, 2000);
              return;
            }
            void listen();
          });
        },
        onEmpty: () => void listen(),
        onError: () => {
          wakeCaptureRef.current = null;
          window.setTimeout(() => void listen(), 500);
        },
      });
      if (!wakeLoopRef.current) {
        handle?.cancel();
        return;
      }
      wakeCaptureRef.current = handle;
    };
    void listen();
  }, []);

  useEffect(() => {
    setSupported(voiceCaptureSupported());
    startWakeListener();
    return stopWakeListener;
  }, [startWakeListener, stopWakeListener]);

  /** True while one AI request is in flight — prevents duplicate calls. */
  const processingRef = useRef(false);

  const ask = useCallback(async (command: string) => {
    if (processingRef.current) return;
    processingRef.current = true;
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
      if (result.error) {
        // Don't speak error messages — return to the local wake listener.
        setReply(result.error);
        toast.error(result.error);
        setWaitingForWake(false);
        setState("listening");
        return;
      }
      const text = result.reply?.trim() ?? "";
      if (!text) {
        setState("listening");
        return;
      }
      setReply(text);
      setState("speaking");
      speak(text, () => {
        if (stateRef.current === "speaking") {
          setWaitingForWake(false);
          setState("listening");
        }
      });
    } catch {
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

  /** Routes one finished transcript: emergency, wake-word gating, or question. */
  function handleTranscript(text: string) {
    if (looksLikeEmergency(text)) {
      armedRef.current = false;
      if (phaseRef.current === "idle") {
        void activateRef.current("handsfree", `Hands-Free trigger: "${text}"`);
      }
      setState("listening");
      return;
    }

    if (armedRef.current) {
      const command = hasWakeWord(text) ? textAfterWakeWord(text) : text;
      if (command.trim().length === 0) {
        // Wake word repeated with no command — stay armed, never send an
        // empty question to the AI.
        setState("listening");
        return;
      }
      armedRef.current = false;
      void askRef.current(command);
      return;
    }

    if (hasWakeWord(text)) {
      const after = textAfterWakeWord(text);
      if (after.length > 3) {
        void askRef.current(after);
      } else {
        // Wake word alone ("Hey Aurollis") — the next utterance is the command.
        armedRef.current = true;
        setState("listening");
      }
      return;
    }

    // Not addressed to Aurollis — keep listening without calling the AI.
    setState("listening");
  }

  /** One recorded utterance → server transcription → transcript routing. */
  async function handleAudio(blob: Blob) {
    setState("transcribing");
    const outcome = await transcribeBlob(blob, STT_LANGUAGE);
    if (stateRef.current !== "transcribing") return; // disabled meanwhile
    if (!outcome.ok) {
      // Clear error, visible in the panel and as a toast, with a retry path —
      // the UI must never sit on "Transcribing…".
      setErrorMessage(outcome.error);
      toast.error(outcome.error);
      setWaitingForWake(false);
      setState("error");
      return;
    }
    const text = outcome.transcript;
    if (!text) {
      toast.error("I couldn't understand that. Please try again.");
      setState("listening");
      return;
    }
    setHeard(text);
    handleTranscript(text);
    // A wake-only transcript keeps React in `listening`, so explicitly bump
    // the take to start a fresh recorder for the follow-up command.
    setTake((current) => current + 1);
  }

  const handleAudioRef = useRef(handleAudio);
  handleAudioRef.current = handleAudio;

  // Capture runs exactly while state === "listening" and a command is armed.
  // `take` restarts capture after a quiet/no-speech recording.
  useEffect(() => {
    if (state !== "listening") return;
    let disposed = false;
    let handle: VoiceCaptureHandle | null = null;

    void startVoiceCapture({
      onAudio: (blob) => {
        if (!disposed) void handleAudioRef.current(blob);
      },
      onEmpty: () => {
        // Silence or accidental mic noise — never sent anywhere. Keep listening.
        if (!disposed) setTake((t) => t + 1);
      },
      onError: (code, message) => {
        if (disposed) return;
        toast.error(message);
        if (code === "permission-denied" || code === "no-microphone" || code === "unsupported") {
          setErrorMessage(message);
          setState("error");
        } else {
          setTake((t) => t + 1);
        }
      },
    }).then((h) => {
      if (disposed) {
        h?.cancel();
        return;
      }
      handle = h;
      captureRef.current = h;
    });

    return () => {
      disposed = true;
      captureRef.current = null;
      handle?.cancel();
    };
  }, [state, take]);

  function enable() {
    stopWakeListener();
    wakeCaptureRef.current?.cancel();
    wakeCaptureRef.current = null;
    if (!voiceCaptureSupported()) {
      const message =
        "Voice recognition isn't supported in this browser. Please use a supported browser or type your message instead.";
      setErrorMessage(message);
      setState("error");
      toast.error(message);
      return;
    }
    setHeard("");
    setReply("");
    setErrorMessage("");
    armedRef.current = false;
    setWaitingForWake(false);
    setState("listening");
    toast.success('Always listening. Say "Hey Aurollis" followed by a question.');
  }

  function disable() {
    armedRef.current = false;
    setWaitingForWake(false);
    captureRef.current?.cancel();
    captureRef.current = null;
    stopSpeaking();
    setState("idle");
    setHeard("");
    setReply("");
    setErrorMessage("");
    window.setTimeout(startWakeListener, 0);
    toast.success("Hands-Free Mode off.");
  }

  function haltSpeech() {
    stopSpeaking();
    if (stateRef.current === "speaking") setState("listening");
  }

  const active = state !== "idle";

  return (
    <div className="fixed bottom-[calc(9.75rem+env(safe-area-inset-bottom,0px))] right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col items-end gap-3 print:hidden md:bottom-28 md:right-6">
      {active ? (
        <div className="glass-strong w-[min(22rem,calc(100vw-2rem))] !rounded-2xl p-5 text-center text-sm text-card-foreground">
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 flex-1 items-center justify-center gap-2 font-semibold">
              {state === "thinking" || state === "transcribing" ? (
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
          {state === "error" && errorMessage ? (
            <p className="mt-2 text-xs leading-relaxed text-destructive">{errorMessage}</p>
          ) : null}
          {reply ? (
            <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-foreground">{reply}</p>
          ) : null}
          <p className="mt-3 text-[0.7rem] leading-relaxed text-muted-foreground">
            Say “Aurollis, I need help” to open Emergency Mode.
          </p>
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
