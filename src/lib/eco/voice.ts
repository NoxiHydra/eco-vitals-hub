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

/** Number of microphone captures currently holding an open stream. */
let openCaptures = 0;

/**
 * True while any capture is open (wake listener, command capture, assistant
 * dictation). Callers use this to avoid opening a second stream on the same
 * microphone.
 */
export function isVoiceCaptureActive(): boolean {
  return openCaptures > 0;
}

const captureStartListeners = new Set<() => void>();

/**
 * Subscribe to foreground captures opening (not `background: true` ones, such
 * as the wake listener). Background listeners use this to release the mic.
 */
export function onVoiceCaptureStart(listener: () => void): () => void {
  captureStartListeners.add(listener);
  return () => {
    captureStartListeners.delete(listener);
  };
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
/** How often the analyser is sampled while recording. */
const METER_INTERVAL_MS = 100;

/**
 * One shared AudioContext for speech detection. iOS Safari and Chrome leave an
 * AudioContext suspended until it is created or resumed inside a user gesture;
 * reusing one unlocked context keeps the analyser honest across quiet wake
 * windows instead of reading a silent, stuck stream.
 */
let analysisContext: AudioContext | null = null;

function getAnalysisContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!analysisContext || analysisContext.state === "closed") analysisContext = new Ctor();
    return analysisContext;
  } catch {
    return null;
  }
}

/** Call from a click/key handler so the analyser can start running. */
export function primeAudioAnalysis(): void {
  const context = getAnalysisContext();
  if (context && context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
}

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
  /** RMS above which audio counts as speech. Raise it for noisy wake windows. */
  speechRmsThreshold?: number;
  /** Speech shorter than this is noise — the window ends via `onEmpty`. */
  minSpeechMs?: number;
  /** Ambient listener capture: yields the mic when a foreground capture starts. */
  background?: boolean;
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
  const speechThreshold = opts.speechRmsThreshold ?? SPEECH_RMS_THRESHOLD;
  const minSpeechMs = opts.minSpeechMs ?? 0;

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
  let detectedSpeech = false;
  let speechMs = 0;
  let lastSpeechAt = Date.now();
  const startedAt = Date.now();

  // Silence detection via an analyser node on the shared, gesture-unlocked
  // context. When the context is still suspended (no user gesture yet) the
  // analyser reads pure silence, so speech gating is skipped and the window
  // simply uploads what it captured instead of never detecting speech.
  let audioContext: AudioContext | null = getAnalysisContext();
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let meter: ReturnType<typeof setInterval> | null = null;
  let speechGateReliable = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  try {
    if (audioContext) {
      if (audioContext.state === "suspended") {
        // Some browsers keep resume() pending until the next user gesture —
        // never let that stall the recording, just check the state after a
        // short grace period.
        await Promise.race([
          audioContext.resume().catch(() => undefined),
          new Promise<void>((resolve) => setTimeout(resolve, 250)),
        ]);
      }
      if (audioContext.state === "running") {
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;
        sourceNode = audioContext.createMediaStreamSource(stream);
        sourceNode.connect(analyser);
        speechGateReliable = true;
        const buffer = new Uint8Array(analyser.fftSize);
        meter = setInterval(() => {
          analyser.getByteTimeDomainData(buffer);
          let sum = 0;
          for (let i = 0; i < buffer.length; i += 1) {
            const v = (buffer[i]! - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / buffer.length);
          if (rms > speechThreshold) {
            detectedSpeech = true;
            speechMs += METER_INTERVAL_MS;
            lastSpeechAt = Date.now();
          } else if (detectedSpeech && Date.now() - lastSpeechAt >= silenceMs) {
            finish();
          } else if (!detectedSpeech && Date.now() - startedAt >= noSpeechMs) {
            // Nobody started speaking — end this take quietly instead of
            // holding the microphone open until maxDurationMs.
            finish();
          }
        }, METER_INTERVAL_MS);
      } else {
        audioContext = null;
      }
    }
  } catch {
    audioContext = null;
    speechGateReliable = false;
    sourceNode = null;
  }

  let maxTimer: ReturnType<typeof setTimeout> | null = null;
  let released = false;

  const cleanup = () => {
    if (meter !== null) clearInterval(meter);
    if (maxTimer !== null) clearTimeout(maxTimer);
    if (fallbackTimer !== null) clearTimeout(fallbackTimer);
    try {
      sourceNode?.disconnect();
    } catch {
      /* already disconnected */
    }
    sourceNode = null;
    stream.getTracks().forEach((track) => track.stop());
    if (!released) {
      released = true;
      openCaptures = Math.max(0, openCaptures - 1);
    }
  };

  const emit = () => {
    cleanup();
    if (cancelled) return;
    const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
    const longEnough = Date.now() - startedAt >= MIN_RECORDING_MS;
    const spokeEnough = speechGateReliable ? detectedSpeech && speechMs >= minSpeechMs : true;
    if (!spokeEnough || !longEnough || blob.size === 0) {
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

  openCaptures += 1;
  recorder.start(250);
  if (!opts.background) {
    for (const listener of captureStartListeners) listener();
  }
  maxTimer = setTimeout(finish, maxDurationMs);
  if (!speechGateReliable) {
    // Without a live analyser this window cannot detect silence, so close it
    // at the "no speech" mark and let the caller decide what to do with it.
    fallbackTimer = setTimeout(finish, Math.min(noSpeechMs, maxDurationMs));
  }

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

export type TranscriptionFailureCode =
  "rate-limited" | "timeout" | "network" | "not-configured" | "rejected" | "failed";

export type TranscriptionOutcome =
  | { ok: true; transcript: string }
  | { ok: false; error: string; code: TranscriptionFailureCode; retryAfterMs?: number };

/**
 * Shared client-side pause after the STT endpoint reports a rate limit, so no
 * voice surface (wake word, dictation, assistant) keeps hammering it.
 */
let transcriptionCooldownUntil = 0;

function readRetryAfterMs(
  response: Response,
  payload: { retryAfterMs?: unknown },
): number | undefined {
  if (typeof payload.retryAfterMs === "number" && Number.isFinite(payload.retryAfterMs)) {
    return Math.min(120_000, Math.max(0, payload.retryAfterMs));
  }
  const header = response.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(120_000, seconds * 1000);
  }
  return undefined;
}

/**
 * Uploads one recording to the server-side Whisper STT endpoint. Aborted
 * after `timeoutMs` so the UI can never stay stuck on "Transcribing…".
 */
export async function transcribeBlob(
  blob: Blob,
  language = "en",
  timeoutMs = 20000,
): Promise<TranscriptionOutcome> {
  const waitMs = transcriptionCooldownUntil - Date.now();
  if (waitMs > 0) {
    return {
      ok: false,
      code: "rate-limited",
      retryAfterMs: waitMs,
      error: "Voice is cooling down for a moment — I'll be ready again shortly.",
    };
  }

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
      return {
        ok: false,
        code: "timeout",
        error: "Transcription took too long. Please try again.",
      };
    }
    return {
      ok: false,
      code: "network",
      error: "Voice transcription couldn't connect. Please check your connection.",
    };
  }

  let payload: { transcript?: unknown; error?: unknown; retryAfterMs?: unknown } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const code: TranscriptionFailureCode =
      response.status === 429
        ? "rate-limited"
        : response.status === 503
          ? "not-configured"
          : response.status === 400 || response.status === 413 || response.status === 415
            ? "rejected"
            : "failed";
    const retryAfterMs = code === "rate-limited" ? readRetryAfterMs(response, payload) : undefined;
    if (code === "rate-limited") {
      transcriptionCooldownUntil = Date.now() + (retryAfterMs ?? 12_000);
    }
    return {
      ok: false,
      code,
      ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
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
  let finished = false;
  let watchdog: number | null = null;
  // Speech synthesis can stall silently (missing voices, blocked audio) and
  // never fire `onend`. Release the caller after the expected spoken length.
  const estimateMs = Math.min(180_000, 6_000 + chunks.join(" ").length * 140);
  const finish = () => {
    if (finished) return;
    finished = true;
    if (watchdog !== null) window.clearTimeout(watchdog);
    watchdog = null;
    cancelVoiceWait?.();
    onEnd?.();
  };
  watchdog = window.setTimeout(() => {
    if (session === speechSession) finish();
  }, estimateMs);

  const start = () => {
    if (session !== speechSession) return;
    const voice = selectSpeechVoice(synthesis.getVoices());
    let index = 0;
    const speakNext = () => {
      if (session !== speechSession) return;
      if (index >= chunks.length) {
        finish();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[index++]);
      utterance.lang = voice?.lang ?? SPEECH_LANG;
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.onend = speakNext;
      utterance.onerror = () => {
        if (session === speechSession) finish();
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
