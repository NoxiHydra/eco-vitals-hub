/**
 * Server-side speech-to-text. Audio is forwarded to a Whisper-compatible,
 * OpenAI-style `/audio/transcriptions` endpoint. The API key is read from
 * server-only environment variables and never reaches the browser bundle.
 *
 * Configuration (all server-side):
 * - STT_API_KEY  — provider API key. Falls back to GROQ_API_KEY, since the
 *                  default provider is Groq's hosted Whisper endpoint.
 * - STT_BASE_URL — OpenAI-compatible base URL. Default: Groq.
 * - STT_MODEL    — Whisper model id. Default: whisper-large-v3 (best accuracy
 *                  for accented English on Groq; whisper-large-v3-turbo is the
 *                  faster/cheaper alternative).
 */

const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_MODEL = "whisper-large-v3";

export type TranscriptionErrorCode =
  | "not-configured"
  | "invalid-audio"
  | "provider-auth"
  | "rate-limited"
  | "provider-error"
  | "network";

export class TranscriptionError extends Error {
  readonly code: TranscriptionErrorCode;
  /** Suggested wait before retrying, when the provider tells us (rate limits). */
  readonly retryAfterMs: number | undefined;
  constructor(code: TranscriptionErrorCode, message: string, retryAfterMs?: number) {
    super(message);
    this.name = "TranscriptionError";
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Reads a retry delay from a `Retry-After` header or the provider's message
 * ("... Please try again in 2.4s."). Never throws — returns undefined if absent.
 */
function readRetryAfterMs(response: Response, body: string): number | undefined {
  const header = response.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(120_000, Math.round(seconds * 1000));
    }
  }
  const match = /try again in\s+([\d.]+)\s*(ms|s|m)\b/i.exec(body);
  if (match) {
    const value = Number(match[1]);
    if (Number.isFinite(value)) {
      const unit = match[2]?.toLowerCase();
      const ms = unit === "ms" ? value : unit === "m" ? value * 60_000 : value * 1000;
      return Math.min(120_000, Math.max(500, Math.round(ms)));
    }
  }
  return undefined;
}

/** Groq infers the container format from the file extension. */
function fileNameForMime(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base.includes("webm")) return "audio.webm";
  if (base.includes("ogg")) return "audio.ogg";
  if (base.includes("mp4") || base.includes("m4a") || base.includes("aac")) return "audio.m4a";
  if (base.includes("wav")) return "audio.wav";
  if (base.includes("mpeg") || base.includes("mp3")) return "audio.mp3";
  if (base.includes("flac")) return "audio.flac";
  return "audio.webm";
}

/**
 * Transcribes one short utterance. The audio buffer is streamed to the
 * provider and discarded immediately afterwards — nothing is persisted.
 */
export async function transcribeAudio(opts: {
  audio: Blob;
  /** BCP-47-ish language hint understood by the provider, e.g. "en". */
  language?: string;
}): Promise<string> {
  const apiKey = process.env["STT_API_KEY"] ?? process.env["GROQ_API_KEY"];
  if (!apiKey) {
    throw new TranscriptionError(
      "not-configured",
      "STT is not configured: set STT_API_KEY (or GROQ_API_KEY) on the server.",
    );
  }

  const baseURL = (process.env["STT_BASE_URL"] ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = process.env["STT_MODEL"] ?? DEFAULT_MODEL;

  const form = new FormData();
  form.append("file", opts.audio, fileNameForMime(opts.audio.type));
  form.append("model", model);
  if (opts.language) form.append("language", opts.language);
  form.append("response_format", "json");
  // Biases Whisper toward Aurollis phrasing without constraining free speech.
  form.append(
    "prompt",
    "Aurollis health questions: heart rate, baseline, trends, sleep, steps, hydration. Emergency phrases: Aurollis, I need help.",
  );

  let response: Response;
  try {
    response = await fetch(`${baseURL}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[stt] provider request failed:", error instanceof Error ? error.message : error);
    throw new TranscriptionError("network", "Could not reach the transcription provider.");
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`[stt] provider returned ${response.status}: ${body.slice(0, 500)}`);
    if (response.status === 400) {
      throw new TranscriptionError("invalid-audio", "The audio could not be transcribed.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new TranscriptionError("provider-auth", "The transcription provider rejected the key.");
    }
    if (response.status === 429) {
      throw new TranscriptionError(
        "rate-limited",
        "The transcription provider is busy.",
        readRetryAfterMs(response, body) ?? 15_000,
      );
    }
    throw new TranscriptionError("provider-error", "The transcription provider failed.");
  }

  let payload: { text?: unknown };
  try {
    payload = (await response.json()) as { text?: unknown };
  } catch {
    throw new TranscriptionError("provider-error", "The transcription provider returned bad JSON.");
  }

  return typeof payload.text === "string" ? payload.text.replace(/\s+/g, " ").trim() : "";
}
