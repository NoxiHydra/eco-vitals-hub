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

function hasWakeWord(text: string): boolean {
  const lower = text.toLowerCase();
  return WAKE_PATTERNS.some((p) => p.test(lower));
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
  const stateRef = useRef<HandsFreeState>("off");
  stateRef.current = state;

  const ecoRef = useRef({ records, baseline, pattern, demoMode });
  ecoRef.current = { records, baseline, pattern, demoMode };

  useEffect(() => {
    setSupported(speechRecognitionSupported());
  }, []);

  const say = useCallback((text: string) => {
    setState("speaking");
    speak(text, () => {
      armedRef.current = false;
      setState((prev) => (prev === "off" ? "off" : "wake"));
    });
  }, []);

  const handleCommand = useCallback(
    async (command: string) => {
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

  // Recognition runs whenever hands-free is on and nothing is being spoken.
  useEffect(() => {
    if (state === "off" || state === "speaking" || state === "thinking") return;

    const handle = startRecognition({
      continuous: true,
      onResult: ({ transcript, isFinal }) => {
        setHeard(transcript);
        if (!isFinal) return;
        const text = transcript.trim();
        if (!text) return;

        if (looksLikeEmergency(text)) {
          armedRef.current = false;
          if (phase === "idle") {
            void activate("handsfree", `Hands-Free trigger: "${text}"`);
          }
          return;
        }

        if (armedRef.current) {
          armedRef.current = false;
          void handleCommand(text);
          return;
        }

        if (hasWakeWord(text)) {
          const after = text
            .toLowerCase()
            .replace(/^.*?eco ?vitals[,.! ]*/, "")
            .trim();
          if (after.length > 3) {
            void handleCommand(after);
          } else {
            armedRef.current = true;
            setState("listening");
          }
        }
      },
      onError: (message) => {
        toast.error(message);
        setState("off");
      },
      onEnd: () => {
        // Chrome ends long sessions; re-arm by nudging state so the effect reruns.
        setState((prev) => (prev === "listening" ? "wake" : prev === "wake" ? "listening" : prev));
      },
    });

    if (!handle) {
      toast.error("Voice recognition is not supported in this browser.");
      setState("off");
      return;
    }
    return () => handle.stop();
  }, [state, activate, phase, handleCommand]);

  function enable() {
    if (!speechRecognitionSupported()) {
      toast.error("Voice recognition is not supported in this browser.");
      return;
    }
    setHeard("");
    setReply("");
    armedRef.current = false;
    setState("wake");
    toast.success('Hands-Free Mode on. Say "Hey EcoVitals".');
  }

  function disable() {
    armedRef.current = false;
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
