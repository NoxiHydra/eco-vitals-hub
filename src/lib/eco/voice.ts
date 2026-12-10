/**
 * Browser voice helpers. Everything here is browser-only — call from effects
 * or event handlers, never during render/SSR.
 *
 * Primary transcription path: microphone audio is captured with MediaRecorder
 * and uploaded to the server-side Whisper STT endpoint (/api/transcribe).
 *
 * The Web Speech API helpers below (startRecognition & friends) are kept ONLY
 * as an on-device, opt-in fallback for the emergency SOS sentinel — that audio
 * never leaves the browser. They must not be used for AI transcription.
 */

/* ------------------------------------------------------------------------ */
/* Microphone capture (primary path)                                        */
/* ------------------------------------------------------------------------ */

export type VoiceCaptureErrorCode =
  "unsupported" | "permission-denied" | "no-microphone" | "recorder-error";

export interface VoiceCaptureHandle {
  /** Stop recording now and emit whatever was captured. */
  finish: () => void;
  /** Stop recording and discard the audio. */
  cancel: () => void;
}

export function voiceCaptureSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof window.MediaRecorder === "function"
  );
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

function pickMimeType(): string | null {
  for (const mime of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
}

/** RMS below this counts as silence. Mic levels vary, so keep it low. */
const SPEECH_RMS_THRESHOLD = 0.015;
/** Recordings shorter than this are discarded as accidental noise. */
const MIN_RECORDING_MS = 500;

/**
 * Records one utterance from the microphone. Recording stops automatically
 * after `silenceMs` of quiet once speech has been detected, at
 * `maxDurationMs`, or when no speech at all is heard within `noSpeechMs` of
 * starting — whichever comes first. The captured audio is delivered to
 * `onAudio` exactly once (unless cancelled).
 */
export async function startVoiceCapture(opts: {
  onAudio: (blob: Blob) => void;
  /** Called when the recording contained no usable speech — not an error. */
  onEmpty?: () => void;
  onError: (code: VoiceCaptureErrorCode, message: string) => void;
  silenceMs?: number;
  maxDurationMs?: number;
  /** Max wait for the first sound before giving up quietly. */
  noSpeechMs?: number;
}): Promise<VoiceCaptureHandle | null> {
  if (!voiceCaptureSupported()) {
    opts.onError(
      "unsupported",
      "Voice recording isn't supported in this browser. Please use a supported browser or type your message instead.",
    );
    return null;
  }

  // Long enough for natural mid-sentence pauses — a pause must not cut the
  // sentence, and a sensible maximum keeps recordings (and uploads) bounded.
  const silenceMs = opts.silenceMs ?? 2000;
  const maxDurationMs = opts.maxDurationMs ?? 30000;
  const noSpeechMs = opts.noSpeechMs ?? 10000;

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") {
      opts.onError("permission-denied", "Microphone access is required for voice input.");
    } else if (name === "NotFoundError" || name === "OverconstrainedError") {
      opts.onError("no-microphone", "No microphone was found on this device.");
    } else {
      opts.onError("recorder-error", "The microphone could not be started.");
    }
    return null;
  }

  const chunks: Blob[] = [];
  let recorder: MediaRecorder;
  try {
    const mimeType = pickMimeType();
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    opts.onError("unsupported", "Voice recording isn't supported in this browser.");
    return null;
  }

  let cancelled = false;
  let finished = false;
  let hasSpeech = false;
  let lastSpeechAt = Date.now();
  const startedAt = Date.now();

  // Silence detection via an analyser node. If AudioContext is unavailable,
  // recording simply runs until maxDurationMs or a manual finish().
  let audioContext: AudioContext | null = null;
  let meter: ReturnType<typeof setInterval> | null = null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioContext = new Ctor();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Uint8Array(analyser.fftSize);
      meter = setInterval(() => {
        analyser.getByteTimeDomainData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const v = (buffer[i]! - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buffer.length);
        if (rms > SPEECH_RMS_THRESHOLD) {
          hasSpeech = true;
          lastSpeechAt = Date.now();
        } else if (hasSpeech && Date.now() - lastSpeechAt >= silenceMs) {
          finish();
        } else if (!hasSpeech && Date.now() - startedAt >= noSpeechMs) {
          // Nobody started speaking — end this take quietly instead of
          // holding the microphone open until maxDurationMs.
          finish();
        }
      }, 100);
    }
  } catch {
    audioContext = null;
  }

  let maxTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (meter !== null) clearInterval(meter);
    if (maxTimer !== null) clearTimeout(maxTimer);
    stream.getTracks().forEach((track) => track.stop());
    void audioContext?.close().catch(() => undefined);
  };

  const emit = () => {
    cleanup();
    if (cancelled) return;
    const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
    const longEnough = Date.now() - startedAt >= MIN_RECORDING_MS;
    if (!hasSpeech || !longEnough || blob.size === 0) {
      opts.onEmpty?.();
      return;
    }
    opts.onAudio(blob);
  };

  function finish() {
    if (finished) return;
    finished = true;
    try {
      if (recorder.state !== "inactive") recorder.stop();
    } catch {
      emit();
    }
  }

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  recorder.onstop = emit;
  recorder.onerror = () => {
    if (finished) return;
    finished = true;
    cleanup();
    if (!cancelled) opts.onError("recorder-error", "The recording failed. Please try again.");
  };

  recorder.start(250);
  maxTimer = setTimeout(finish, maxDurationMs);

  return {
    finish,
    cancel: () => {
      cancelled = true;
      finish();
    },
  };
}

/* ------------------------------------------------------------------------ */
/* Transcription upload (primary path)                                      */
/* ------------------------------------------------------------------------ */

export type TranscriptionOutcome = { ok: true; transcript: string } | { ok: false; error: string };

/**
 * Uploads one recording to the server-side Whisper STT endpoint. Aborted
 * after `timeoutMs` so the UI can never stay stuck on "Transcribing…".
 */
export async function transcribeBlob(
  blob: Blob,
  language = "en",
  timeoutMs = 20000,
): Promise<TranscriptionOutcome> {
  const form = new FormData();
  form.append("audio", blob, "voice.webm");
  form.append("language", language);

  let response: Response;
  try {
    response = await fetch("/api/transcribe", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { ok: false, error: "Transcription took too long. Please try again." };
    }
    return {
      ok: false,
      error: "Voice transcription couldn't connect. Please check your connection.",
    };
  }

  let payload: { transcript?: unknown; error?: unknown } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    return {
      ok: false,
      error:
        typeof payload.error === "string"
          ? payload.error
          : "Voice transcription failed. Please try again.",
    };
  }
  return {
    ok: true,
    transcript: typeof payload.transcript === "string" ? payload.transcript.trim() : "",
  };
}

/* ------------------------------------------------------------------------ */
/* On-device Web Speech API fallback (SOS sentinel only — do not use for AI) */
/* ------------------------------------------------------------------------ */

/**
 * Default recognition language for the on-device fallback: Indian English.
 * Browsers that don't know `en-IN` fall back to their own default English.
 */
export const SPEECH_LANG = "en-IN";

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

/** Starts a short, local-only wake-word listener. The transcript never leaves the browser. */
export function startWakeWordRecognition(opts: {
  onWake: () => void;
  onError?: (message: string, code: string) => void;
  onEnd?: () => void;
}): RecognitionHandle | null {
  let triggered = false;
  const recognitionOpts: Parameters<typeof startRecognition>[0] = {
    continuous: true,
    onResult: ({ transcript }) => {
      if (!triggered && /\bhey,?\s+(?:aurollis|eco[- ]?vitals)\b/i.test(transcript)) {
        triggered = true;
        opts.onWake();
      }
    },
  };
  if (opts.onError) recognitionOpts.onError = opts.onError;
  if (opts.onEnd) recognitionOpts.onEnd = opts.onEnd;
  return startRecognition(recognitionOpts);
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
  recognition.lang = SPEECH_LANG;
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

let speechSession = 0;
let cancelVoiceWait: (() => void) | null = null;

function selectSpeechVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const indianVoices = voices.filter((voice) => /^en[-_]in\b/i.test(voice.lang));
  return (
    indianVoices.find((voice) => /natural|neural|enhanced|premium/i.test(voice.name)) ??
    indianVoices[0] ??
    voices.find((voice) => /^en[-_]/i.test(voice.lang))
  );
}

function speechChunks(text: string): string[] {
  const clean = text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\n\s*[-*]\s+/g, ". ")
    .replace(/\n+/g, ". ")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [];

  const chunks: string[] = [];
  let current = "";
  for (const sentence of clean.split(/(?<=[.!?])\s+/)) {
    for (const word of sentence.split(/\s+/)) {
      if (current && current.length + word.length + 1 > 240) {
        chunks.push(current);
        current = "";
      }
      current += `${current ? " " : ""}${word}`;
    }
    if (current) {
      chunks.push(current);
      current = "";
    }
  }
  return chunks;
}

/** Speaks the full response in an Indian English voice when one is available. */
export function speak(text: string, onEnd?: () => void): void {
  stopSpeaking();
  const chunks = speechChunks(text);
  if (!speechSynthesisSupported() || chunks.length === 0) {
    onEnd?.();
    return;
  }

  const session = speechSession;
  const synthesis = window.speechSynthesis;
  const start = () => {
    if (session !== speechSession) return;
    const voice = selectSpeechVoice(synthesis.getVoices());
    let index = 0;
    const speakNext = () => {
      if (session !== speechSession) return;
      if (index >= chunks.length) {
        onEnd?.();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[index++]);
      utterance.lang = voice?.lang ?? SPEECH_LANG;
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.onend = speakNext;
      utterance.onerror = () => {
        if (session === speechSession) onEnd?.();
      };
      synthesis.speak(utterance);
    };
    speakNext();
  };

  if (synthesis.getVoices().length > 0) {
    start();
    return;
  }

  // Some browsers populate voices asynchronously; never delay speech indefinitely.
  const ready = () => {
    cancelVoiceWait?.();
    start();
  };
  const timer = window.setTimeout(ready, 350);
  synthesis.addEventListener("voiceschanged", ready, { once: true });
  cancelVoiceWait = () => {
    window.clearTimeout(timer);
    synthesis.removeEventListener("voiceschanged", ready);
    cancelVoiceWait = null;
  };
}

export function stopSpeaking(): void {
  speechSession += 1;
  cancelVoiceWait?.();
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();
}

const EMERGENCY_PATTERNS: RegExp[] = [
  /\b(?:aurollis|ecovitals)[, ]+(i )?need help\b/,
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
