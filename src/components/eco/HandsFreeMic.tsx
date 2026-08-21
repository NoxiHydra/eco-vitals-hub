import { Loader2, Mic, MicOff, Volume2, X } from "lucide-react";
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
  speechRecognitionSupported,
  startRecognition,
  stopSpeaking,
} from "@/lib/eco/voice";

type HandsFreeState = "off" | "wake" | "listening" | "thinking" | "speaking";

const WAKE_PATTERNS = [/\bhey,? ?eco ?vitals\b/, /\bhi,? ?eco ?vitals\b/, /\beco ?vitals\b/];

/**
 * The recognizer emits `isFinal` segments mid-utterance (e.g. after a short
 * pause), so a single event never means the user finished speaking. Speech is
 * buffered and only submitted after this much silence.
 */
const SILENCE_TIMEOUT_MS = 1600;

function hasWakeWord(text: string): boolean {
  const lower = text.toLowerCase();
  return WAKE_PATTERNS.some((p) => p.test(lower));
}

/** Returns the text following the first wake-word occurrence, or "". */
function textAfterWakeWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/^.*?eco ?vitals\b[,.! ]*/, "")
    .trim();
}

const STATE_COPY: Record<Exclude<HandsFreeState, "off">, string> = {
  wake: 'Say "Hey EcoVitals"',
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
};

/**
 * Floating hands-free control available on every page. Tap to enable, then say
 * "Hey EcoVitals" followed by a question — or an emergency phrase, which opens
 * Emergency Mode and logs a record.
 */
export function HandsFreeMic() {
  const { records, baseline, pattern, demoMode } = useEco();
  const { activate, phase } = useEmergency();
  const [state, setState] = useState<HandsFreeState>("off");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [supported, setSupported] = useState(true);

  const armedRef = useRef(false);
  const processingRef = useRef(false);
  const stateRef = useRef<HandsFreeState>("off");
  stateRef.current = state;

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const activateRef = useRef(activate);
  activateRef.current = activate;

  const ecoRef = useRef({ records, baseline, pattern, demoMode });
  ecoRef.current = { records, baseline, pattern, demoMode };

  // Accumulated speech: final segments plus the latest interim fragment.
  const finalSegmentsRef = useRef("");
  const interimRef = useRef("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Recognition lifecycle guards — one active session, restarted on `onend`.
  const recognitionRef = useRef<ReturnType<typeof startRecognition>>(null);
  const recognitionRunningRef = useRef(false);
  const startListeningRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    setSupported(speechRecognitionSupported());
  }, []);

  const combinedTranscript = () =>
    `${finalSegmentsRef.current} ${interimRef.current}`.replace(/\s+/g, " ").trim();

  function clearSilenceTimer() {
    if (silenceTimerRef.current !== null) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }

  function clearSpeechBuffers() {
    finalSegmentsRef.current = "";
    interimRef.current = "";
    clearSilenceTimer();
  }

  const say = useCallback((text: string) => {
    setState("speaking");
    speak(text, () => {
      processingRef.current = false;
      armedRef.current = false;
      setState((prev) => (prev === "off" ? "off" : "wake"));
    });
  }, []);

  const handleCommand = useCallback(
    async (command: string) => {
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
        const text =
          result.error ?? result.reply ?? "I couldn't answer that right now. Please try again.";
        setReply(text);
        say(text);
      } catch {
        const text = "I couldn't reach the assistant. Please try again.";
        setReply(text);
        say(text);
      }
    },
    [say],
  );

  const handleCommandRef = useRef(handleCommand);
  handleCommandRef.current = handleCommand;

  /** Handles one completed utterance (called after the user stopped speaking). */
  function processUtterance(raw: string) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text || processingRef.current) return;

    if (looksLikeEmergency(text)) {
      armedRef.current = false;
      if (phaseRef.current === "idle") {
        void activateRef.current("handsfree", `Hands-Free trigger: "${text}"`);
      }
      return;
    }

    if (armedRef.current || stateRef.current === "listening") {
      armedRef.current = false;
      const command = hasWakeWord(text) ? textAfterWakeWord(text) : text;
      void handleCommandRef.current(command.length > 0 ? command : text);
      return;
    }

    if (hasWakeWord(text)) {
      const after = textAfterWakeWord(text);
      if (after.length > 3) {
        void handleCommandRef.current(after);
      } else {
        armedRef.current = true;
        setState("listening");
      }
    }
  }

  /** Silence detected: the user finished speaking — submit the full utterance. */
  function flushUtterance() {
    silenceTimerRef.current = null;
    const text = combinedTranscript();
    finalSegmentsRef.current = "";
    interimRef.current = "";
    processUtterance(text);
  }

  function handleResult({ transcript, isFinal }: { transcript: string; isFinal: boolean }) {
    if (isFinal) {
      finalSegmentsRef.current = `${finalSegmentsRef.current} ${transcript}`.trim();
      interimRef.current = "";
    } else {
      interimRef.current = transcript;
    }
    setHeard(combinedTranscript());
    // Any speech activity (interim or final) resets the silence timer, so the
    // request is only sent once the user has actually stopped talking.
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(flushUtterance, SILENCE_TIMEOUT_MS);
  }

  const handleResultRef = useRef(handleResult);
  handleResultRef.current = handleResult;

  const stopListening = useCallback(() => {
    recognitionRunningRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
  }, []);

  const startListening = useCallback(() => {
    if (recognitionRunningRef.current) return;
    const handle = startRecognition({
      continuous: true,
      onResult: (result) => handleResultRef.current(result),
      onError: (message, code) => {
        // Benign: no speech detected — the session ends and is restarted quietly.
        if (code === "no-speech") return;
        toast.error(message);
        if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") {
          armedRef.current = false;
          // Set the ref synchronously so the `onend` handler doesn't restart.
          stateRef.current = "off";
          setState("off");
        }
      },
      onEnd: () => {
        recognitionRunningRef.current = false;
        recognitionRef.current = null;
        // Restart if recognition ended unexpectedly while Hands-Free Mode is on.
        const s = stateRef.current;
        if (s === "wake" || s === "listening") startListeningRef.current();
      },
    });
    if (!handle) {
      toast.error("Voice recognition is not supported in this browser.");
      stateRef.current = "off";
      setState("off");
      return;
    }
    recognitionRef.current = handle;
    recognitionRunningRef.current = true;
  }, []);
  startListeningRef.current = startListening;

  // Recognition runs whenever hands-free is on and nothing is being spoken.
  useEffect(() => {
    if (state === "wake" || state === "listening") {
      startListening();
    } else {
      stopListening();
    }
    return () => stopListening();
  }, [state, startListening, stopListening]);

  useEffect(() => () => clearSilenceTimer(), []);

  function enable() {
    if (!speechRecognitionSupported()) {
      toast.error("Voice recognition is not supported in this browser.");
      return;
    }
    clearSpeechBuffers();
    setHeard("");
    setReply("");
    armedRef.current = false;
    processingRef.current = false;
    setState("wake");
    toast.success('Hands-Free Mode on. Say "Hey EcoVitals".');
  }

  function disable() {
    armedRef.current = false;
    processingRef.current = false;
    clearSpeechBuffers();
    stopListening();
    stopSpeaking();
    setState("off");
    setHeard("");
    toast.success("Hands-Free Mode off.");
  }

  const active = state !== "off";

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2 print:hidden">
      {active ? (
        <div className="glass-panel w-72 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-semibold">
              {state === "thinking" ? (
                <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
              ) : state === "speaking" ? (
                <Volume2 className="size-4 text-primary" aria-hidden />
              ) : (
                <span className="relative grid size-4 place-items-center">
                  <span className="absolute size-3 animate-ping rounded-full bg-primary/60" />
                  <span className="size-2 rounded-full bg-primary" />
                </span>
              )}
              {STATE_COPY[state]}
            </span>
            <button
              type="button"
              onClick={disable}
              aria-label="Exit Hands-Free Mode"
              className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          {heard ? (
            <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">Heard: “{heard}”</p>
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
