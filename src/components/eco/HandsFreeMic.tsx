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
  speechRecognitionSupported,
  speak,
  startVoiceCapture,
  stopSpeaking,
  startWakeWordRecognition,
  transcribeBlob,
  voiceCaptureSupported,
  type VoiceCaptureHandle,
} from "@/lib/eco/voice";

type HandsFreeState = "idle" | "listening" | "transcribing" | "thinking" | "speaking" | "error";

const WAKE_PATTERNS = [
  /\bhey,? ?eco[- ]?vitals\b/,
  /\bhi,? ?eco[- ]?vitals\b/,
  /\beco[- ]?vitals\b/,
];

/** Spoken language hint sent to the Whisper STT endpoint. */
const STT_LANGUAGE = "en";

function hasWakeWord(text: string): boolean {
  const lower = text.toLowerCase();
  return WAKE_PATTERNS.some((p) => p.test(lower));
}

/** Returns the text following the first wake-word occurrence, or "". */
function textAfterWakeWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/^.*?eco[- ]?vitals\b[,.! ]*/, "")
    .trim();
}

const STATE_COPY: Record<Exclude<HandsFreeState, "idle">, string> = {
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
  const [alwaysListening, setAlwaysListening] = useState(false);

  const armedRef = useRef(false);
  const wakeRef = useRef<import("@/lib/eco/voice").RecognitionHandle | null>(null);
  const wakeRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeSessionRef = useRef(0);
  const stateRef = useRef<HandsFreeState>("idle");
  stateRef.current = state;

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const activateRef = useRef(activate);
  activateRef.current = activate;

  const ecoRef = useRef({ records, baseline, pattern, demoMode });
  ecoRef.current = { records, baseline, pattern, demoMode };

  const captureRef = useRef<VoiceCaptureHandle | null>(null);

  useEffect(() => {
    setSupported(voiceCaptureSupported());
  }, []);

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
        setWaitingForWake(speechRecognitionSupported());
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
          setWaitingForWake(speechRecognitionSupported());
          setState("listening");
        }
      });
    } catch {
      const message = "EcoVitals AI is temporarily unavailable.";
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
        // Wake word alone ("Hey EcoVitals") — the next utterance is the command.
        armedRef.current = true;
        setState("listening");
      }
      return;
    }

    // Not addressed to EcoVitals — keep listening without calling the AI.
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
  }

  const handleAudioRef = useRef(handleAudio);
  handleAudioRef.current = handleAudio;

  // Web Speech is used only as a lightweight, local wake detector. It often
  // ends by itself after a pause, so restart it while the hands-free session
  // is still armed. It must always stop before MediaRecorder starts.
  useEffect(() => {
    const shouldListen =
      speechRecognitionSupported() &&
      (alwaysListening || (state === "listening" && waitingForWake));
    if (!shouldListen) return;

    const session = wakeSessionRef.current + 1;
    wakeSessionRef.current = session;
    let disposed = false;

    const start = () => {
      if (disposed || wakeSessionRef.current !== session) return;
      const handle = startWakeWordRecognition({
        onWake: () => {
          wakeSessionRef.current += 1;
          wakeRef.current?.stop();
          wakeRef.current = null;
          if (wakeRestartTimerRef.current) clearTimeout(wakeRestartTimerRef.current);
          armedRef.current = true;
          toast.success("Yes? What would you like to know?");
          // Give SpeechRecognition time to release the audio input before
          // the assistant's MediaRecorder requests the same microphone.
          setTimeout(() => {
            if (disposed || wakeSessionRef.current !== session) return;
            setAlwaysListening(false);
            setWaitingForWake(false);
            setState("listening");
          }, 180);
        },
        onError: (message, code) => {
          if (code !== "no-speech") toast.error(message);
          if (code === "not-allowed" || code === "service-not-allowed") {
            setAlwaysListening(false);
            setWaitingForWake(false);
          }
        },
        onEnd: () => {
          wakeRef.current = null;
          if (!disposed && wakeSessionRef.current === session) {
            wakeRestartTimerRef.current = setTimeout(start, 250);
          }
        },
      });
      wakeRef.current = handle;
    };

    start();
    return () => {
      disposed = true;
      wakeSessionRef.current += 1;
      if (wakeRestartTimerRef.current) clearTimeout(wakeRestartTimerRef.current);
      wakeRestartTimerRef.current = null;
      wakeRef.current?.stop();
      wakeRef.current = null;
    };
  }, [alwaysListening, state, waitingForWake]);

  // Capture runs exactly while state === "listening" and a command is armed.
  // `take` restarts capture after a quiet/no-speech recording.
  useEffect(() => {
    if (state !== "listening" || waitingForWake) return;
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
  }, [state, take, waitingForWake]);

  function enable() {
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
    const wakeAvailable = speechRecognitionSupported();
    setAlwaysListening(wakeAvailable);
    setWaitingForWake(wakeAvailable);
    setState("listening");
    toast.success(
      wakeAvailable
        ? 'Always listening. Say "Hey EcoVitals" followed by a question.'
        : "Hands-Free Mode on. Speak your question now.",
    );
  }

  function disable() {
    armedRef.current = false;
    setAlwaysListening(false);
    wakeSessionRef.current += 1;
    if (wakeRestartTimerRef.current) clearTimeout(wakeRestartTimerRef.current);
    wakeRef.current?.stop();
    wakeRef.current = null;
    setWaitingForWake(false);
    captureRef.current?.cancel();
    captureRef.current = null;
    stopSpeaking();
    setState("idle");
    setHeard("");
    setReply("");
    setErrorMessage("");
    toast.success("Hands-Free Mode off.");
  }

  function haltSpeech() {
    stopSpeaking();
    if (stateRef.current === "speaking") setState("listening");
  }

  const active = state !== "idle";

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2 print:hidden">
      {active ? (
        <div className="glass-panel w-72 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-semibold">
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
            Say “EcoVitals, I need help” to open Emergency Mode.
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
              : "Enable Hands-Free Mode"
            : "Voice is unavailable in this browser"
        }
        className={`grid size-14 place-items-center rounded-full shadow-lift transition-transform hover:-translate-y-0.5 ${
          active ? "bg-primary text-primary-foreground" : "glass-strong text-primary"
        }`}
      >
        {active ? (
          <Mic className="size-6" aria-hidden />
        ) : (
          <MicOff className="size-6" aria-hidden />
        )}
      </button>
    </div>
  );
}
