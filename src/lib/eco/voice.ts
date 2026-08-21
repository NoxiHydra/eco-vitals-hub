/**
 * Browser speech helpers (Web Speech API). Everything here is browser-only —
 * call from effects or event handlers, never during render/SSR.
 */

export interface RecognitionResultLike {
  transcript: string;
  isFinal: boolean;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"] ?? null) as RecognitionCtor | null;
}

export function speechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function speechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export interface RecognitionHandle {
  stop: () => void;
}

/**
 * Starts continuous recognition. Returns null when the browser has no
 * speech recognition — callers must show a typing fallback in that case.
 */
export function startRecognition(opts: {
  continuous?: boolean;
  onResult: (result: RecognitionResultLike) => void;
  /** Receives a human-readable message and the raw SpeechRecognition error code. */
  onError?: (message: string, code: string) => void;
  onEnd?: () => void;
}): RecognitionHandle | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = "en-US";
  recognition.continuous = opts.continuous ?? false;
  recognition.interimResults = true;

  recognition.onresult = (event: unknown) => {
    const e = event as {
      resultIndex: number;
      results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
    };
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const result = e.results[i];
      if (!result) continue;
      const alt = result[0];
      if (!alt) continue;
      opts.onResult({ transcript: alt.transcript, isFinal: Boolean(result.isFinal) });
    }
  };
  recognition.onerror = (event: unknown) => {
    const code = (event as { error?: string }).error ?? "unknown";
    const message =
      code === "not-allowed" || code === "service-not-allowed"
        ? "Microphone permission was denied. Enable it in your browser settings."
        : code === "no-speech"
          ? "I didn't catch that — try speaking again."
          : code === "audio-capture"
            ? "No microphone was found on this device."
            : "Voice input stopped unexpectedly.";
    opts.onError?.(message, code);
  };
  recognition.onend = () => opts.onEnd?.();

  try {
    recognition.start();
  } catch {
    opts.onError?.("Voice input could not start.", "start-failed");
    return null;
  }

  let stopped = false;
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    },
  };
}

/** Speaks text aloud. Resolves when speech finishes or is cancelled. */
export function speak(text: string, onEnd?: () => void): void {
  if (!speechSynthesisSupported()) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  // Strip light markdown so the voice doesn't read asterisks.
  const clean = text
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) {
    onEnd?.();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(clean.slice(0, 1200));
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();
}

const EMERGENCY_PATTERNS: RegExp[] = [
  /\becovitals[, ]+(i )?need help\b/,
  /\bi need (emergency )?(assistance|help)\b/,
  /\bemergency (assistance|help|mode)\b/,
  /\bhelp me\b/,
  /\bcall (an )?ambulance\b/,
  /\bsos\b/,
];

/** Heuristic: does this spoken phrase look like an emergency request? */
export function looksLikeEmergency(transcript: string): boolean {
  const text = transcript.toLowerCase().trim();
  if (!text) return false;
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}
