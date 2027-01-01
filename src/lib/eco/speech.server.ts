/**
 * Server-side text-to-speech backed by a Kokoro-compatible OpenAI-style API
 * (Kokoro-FastAPI, or an OpenAI-style audio router that lists its speech models
 * — and their voices — on GET /v1/audio/speech).
 *
 * Environment:
 * - KOKORO_TTS_URL      base URL of the voice server, e.g. https://tts.example.com
 *                       (with or without the /v1 suffix)
 * - KOKORO_TTS_API_KEY  optional bearer token for the voice server
 * - KOKORO_TTS_MODEL    optional model name sent to /audio/speech (default kokoro)
 *
 * The provider's own voice list is the only source of truth for which voices
 * and languages exist — nothing is hardcoded here. When KOKORO_TTS_URL is
 * missing the API answers "not configured" instead of faking audio.
 */

import {
  SPEECH_MESSAGES,
  clampVoiceSpeed,
  isValidVoiceId,
  languageLabel,
  normalizeLanguageCode,
  parseVoiceId,
  type LanguageOption,
  type SpeechFailureCode,
  type VoiceCatalog,
  type VoiceOption,
} from "./speech-settings";

export const TTS_NOT_CONFIGURED_MESSAGE = SPEECH_MESSAGES["not-configured"];

/** Longest passage accepted per synthesis request (one spoken chunk). */
const MAX_TTS_TEXT_LENGTH = 600;
const VOICE_LIST_TTL_MS = 5 * 60_000;
const REQUEST_TIMEOUT_MS = 30_000;
const VOICE_LIST_TIMEOUT_MS = 12_000;
const DEFAULT_MODEL = "kokoro";

export class SpeechServerError extends Error {
  code: SpeechFailureCode;
  status: number;
  constructor(code: SpeechFailureCode, message: string, status: number) {
    super(message);
    this.name = "SpeechServerError";
    this.code = code;
    this.status = status;
  }
}

/** Candidate API roots derived from KOKORO_TTS_URL (with and without /v1). */
function apiRoots(): string[] {
  const raw = (process.env["KOKORO_TTS_URL"] ?? "").trim().replace(/\/+$/, "");
  if (!raw) return [];
  const roots: string[] = [];
  const add = (value: string) => {
    if (value && !roots.includes(value)) roots.push(value);
  };

  if (/\/audio\/speech$/i.test(raw)) add(raw.replace(/\/audio\/speech$/i, ""));
  else if (/\/audio\/voices$/i.test(raw)) add(raw.replace(/\/audio\/voices$/i, ""));
  else if (/\/v1$/i.test(raw)) {
    add(raw);
    add(raw.replace(/\/v1$/i, ""));
  } else {
    add(`${raw}/v1`);
    add(raw);
  }
  return roots;
}

export function ttsConfigured(): boolean {
  return apiRoots().length > 0;
}

function providerHeaders(extra?: Record<string, string>): Record<string, string> {
  const key = (process.env["KOKORO_TTS_API_KEY"] ?? "").trim();
  return {
    ...(key ? { Authorization: `Bearer ${key}` } : {}),
    ...extra,
  };
}

function statusToError(status: number): SpeechServerError {
  if (status === 429) {
    return new SpeechServerError("rate-limited", SPEECH_MESSAGES["rate-limited"], 429);
  }
  if (status === 401 || status === 403) {
    return new SpeechServerError("provider-auth", SPEECH_MESSAGES["provider-auth"], 502);
  }
  if (status === 400 || status === 422) {
    return new SpeechServerError("invalid-input", SPEECH_MESSAGES["invalid-input"], 400);
  }
  if (status === 404 || status === 405 || status === 501) {
    return new SpeechServerError(
      "provider-error",
      "The voice server doesn't expose the expected audio endpoint. Check KOKORO_TTS_URL.",
      502,
    );
  }
  return new SpeechServerError("provider-error", SPEECH_MESSAGES["provider-error"], 502);
}

function normalizeVoiceItem(item: unknown): VoiceOption | null {
  if (typeof item === "string") {
    const id = item.trim();
    if (!isValidVoiceId(id)) return null;
    const parsed = parseVoiceId(id);
    const language = parsed.language || normalizeLanguageCode("en");
    return {
      id,
      label: parsed.name,
      language,
      languageLabel: languageLabel(language),
      ...(parsed.gender ? { gender: parsed.gender } : {}),
    };
  }

  if (typeof item !== "object" || item === null) return null;
  const record = item as Record<string, unknown>;
  const idCandidate = [record["id"], record["voice"], record["name"]].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );
  if (!idCandidate) return null;
  const id = idCandidate.trim();
  if (!isValidVoiceId(id)) return null;

  const parsed = parseVoiceId(id);
  const rawLanguage = [
    record["language"],
    record["lang"],
    record["lang_code"],
    record["language_code"],
  ].find((value): value is string => typeof value === "string" && value.trim().length > 0);
  const language =
    normalizeLanguageCode(rawLanguage) || parsed.language || normalizeLanguageCode("en");

  const rawGender = typeof record["gender"] === "string" ? record["gender"].trim() : "";
  const gender = rawGender
    ? rawGender.charAt(0).toUpperCase() + rawGender.slice(1).toLowerCase()
    : parsed.gender;

  const rawName =
    (typeof record["display_name"] === "string" && record["display_name"].trim()) ||
    (typeof record["label"] === "string" && record["label"].trim()) ||
    "";
  const label = rawName || parsed.name;

  return {
    id,
    label,
    language,
    languageLabel: languageLabel(language),
    ...(gender ? { gender } : {}),
  };
}

function parseVoicePayload(payload: unknown): VoiceOption[] {
  let list: unknown = payload;
  if (typeof payload === "object" && payload !== null && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    list = record["voices"] ?? record["data"] ?? record["models"] ?? [];
  }
  if (!Array.isArray(list)) return [];

  const seen = new Set<string>();
  const voices: VoiceOption[] = [];
  for (const item of list) {
    const voice = normalizeVoiceItem(item);
    if (!voice || seen.has(voice.id)) continue;
    seen.add(voice.id);
    voices.push(voice);
  }
  return voices;
}

function groupLanguages(voices: VoiceOption[]): LanguageOption[] {
  const counts = new Map<string, number>();
  for (const voice of voices) {
    counts.set(voice.language, (counts.get(voice.language) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([code, voiceCount]) => ({ code, label: languageLabel(code), voiceCount }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

interface ProviderCatalog {
  voices: VoiceOption[];
  /** Speech model id the provider expects on /audio/speech, when it reports one. */
  model?: string;
}

interface VoiceCache extends ProviderCatalog {
  at: number;
  root: string;
  languages: LanguageOption[];
}

let voiceCache: VoiceCache | null = null;

/**
 * Reads the model list some OpenAI-style audio routers publish on the speech
 * endpoint itself: each entry names a speech model and the voices it supports.
 */
function parseSpeechModelCatalog(payload: unknown): ProviderCatalog | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as Record<string, unknown>;
  const list = Array.isArray(record["data"])
    ? (record["data"] as unknown[])
    : Array.isArray(payload)
      ? (payload as unknown[])
      : null;
  if (!list) return null;

  for (const entry of list) {
    if (typeof entry !== "object" || entry === null) continue;
    const model = entry as Record<string, unknown>;
    const rawVoices = Array.isArray(model["voices"])
      ? model["voices"]
      : Array.isArray(model["voice"])
        ? model["voice"]
        : [];
    const voices = parseVoicePayload(rawVoices);
    if (voices.length === 0) continue;
    const id = typeof model["id"] === "string" ? model["id"].trim() : "";
    return id ? { voices, model: id } : { voices };
  }
  return null;
}

async function fetchSpeechModelCatalog(root: string): Promise<ProviderCatalog> {
  let response: Response;
  try {
    response = await fetch(`${root}/audio/speech`, {
      headers: providerHeaders({ Accept: "application/json" }),
      signal: AbortSignal.timeout(VOICE_LIST_TIMEOUT_MS),
    });
  } catch {
    throw new SpeechServerError(
      "network",
      "Couldn't reach the voice server. Check KOKORO_TTS_URL and that the server is running.",
      502,
    );
  }
  if (!response.ok) throw statusToError(response.status);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new SpeechServerError(
      "provider-error",
      "The voice server sent a voice list that couldn't be read.",
      502,
    );
  }
  const catalog = parseSpeechModelCatalog(payload);
  if (!catalog) {
    throw new SpeechServerError(
      "voice-unavailable",
      "The voice server reported no available voices.",
      502,
    );
  }
  return catalog;
}

async function fetchCatalogFrom(root: string): Promise<ProviderCatalog> {
  let response: Response;
  try {
    response = await fetch(`${root}/audio/voices`, {
      headers: providerHeaders({ Accept: "application/json" }),
      signal: AbortSignal.timeout(VOICE_LIST_TIMEOUT_MS),
    });
  } catch {
    throw new SpeechServerError(
      "network",
      "Couldn't reach the voice server. Check KOKORO_TTS_URL and that the server is running.",
      502,
    );
  }

  if (response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    const voices = parseVoicePayload(payload);
    if (voices.length > 0) return { voices };
    return fetchSpeechModelCatalog(root);
  }
  if (response.status !== 404 && response.status !== 405 && response.status !== 501) {
    throw statusToError(response.status);
  }
  return fetchSpeechModelCatalog(root);
}

/** Voice + language catalog straight from the TTS provider (short-lived cache). */
export async function listVoiceCatalog(opts: { refresh?: boolean } = {}): Promise<{
  voices: VoiceOption[];
  languages: LanguageOption[];
  model?: string;
}> {
  const roots = apiRoots();
  if (roots.length === 0) {
    throw new SpeechServerError("not-configured", TTS_NOT_CONFIGURED_MESSAGE, 503);
  }
  if (
    !opts.refresh &&
    voiceCache &&
    Date.now() - voiceCache.at < VOICE_LIST_TTL_MS &&
    roots.includes(voiceCache.root)
  ) {
    return {
      voices: voiceCache.voices,
      languages: voiceCache.languages,
      ...(voiceCache.model ? { model: voiceCache.model } : {}),
    };
  }

  let lastError: SpeechServerError | null = null;
  for (const root of roots) {
    try {
      const { voices, model } = await fetchCatalogFrom(root);
      const languages = groupLanguages(voices);
      voiceCache = { at: Date.now(), root, voices, languages, ...(model ? { model } : {}) };
      return { voices, languages, ...(model ? { model } : {}) };
    } catch (error) {
      lastError =
        error instanceof SpeechServerError
          ? error
          : new SpeechServerError("provider-error", SPEECH_MESSAGES["provider-error"], 502);
    }
  }
  throw (
    lastError ?? new SpeechServerError("provider-error", SPEECH_MESSAGES["provider-error"], 502)
  );
}

export async function getVoiceCatalog(opts: { refresh?: boolean } = {}): Promise<VoiceCatalog> {
  if (!ttsConfigured()) {
    return {
      configured: false,
      voices: [],
      languages: [],
      message: TTS_NOT_CONFIGURED_MESSAGE,
    };
  }
  const { voices, languages } = await listVoiceCatalog(opts);
  return { configured: true, voices, languages };
}

/**
 * Synthesizes one chunk of text and returns real audio bytes from the voice
 * server. Throws SpeechServerError; never returns placeholder audio.
 */
export async function synthesizeSpeech(input: {
  text: unknown;
  voice: unknown;
  speed?: unknown;
}): Promise<{ audio: ArrayBuffer; contentType: string }> {
  const roots = apiRoots();
  if (roots.length === 0) {
    throw new SpeechServerError("not-configured", TTS_NOT_CONFIGURED_MESSAGE, 503);
  }

  const text = typeof input.text === "string" ? input.text.trim() : "";
  if (!text) {
    throw new SpeechServerError("invalid-input", "There was no text to read aloud.", 400);
  }
  if (text.length > MAX_TTS_TEXT_LENGTH) {
    throw new SpeechServerError(
      "invalid-input",
      "That passage is too long to read aloud in one go.",
      400,
    );
  }

  const voice = isValidVoiceId(input.voice) ? input.voice.trim() : "";
  if (!voice) {
    throw new SpeechServerError(
      "invalid-input",
      "Choose a voice in Voice & speech settings before reading aloud.",
      400,
    );
  }
  const speed = clampVoiceSpeed(input.speed);

  // Only voices the provider itself lists are allowed through.
  const { voices, model: catalogModel } = await listVoiceCatalog();
  if (!voices.some((option) => option.id === voice)) {
    throw new SpeechServerError("voice-unavailable", SPEECH_MESSAGES["voice-unavailable"], 400);
  }
  const model = (process.env["KOKORO_TTS_MODEL"] ?? "").trim() || catalogModel || DEFAULT_MODEL;

  let lastError: SpeechServerError | null = null;
  for (const root of roots) {
    let response: Response;
    try {
      response = await fetch(`${root}/audio/speech`, {
        method: "POST",
        headers: providerHeaders({
          "Content-Type": "application/json",
          Accept: "audio/*",
        }),
        body: JSON.stringify({ model, input: text, voice, response_format: "mp3", speed }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      lastError = new SpeechServerError(
        "network",
        "Couldn't reach the voice server. Check your connection and try again.",
        502,
      );
      continue;
    }

    if (!response.ok) {
      lastError = statusToError(response.status);
      continue;
    }

    const contentType = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
    if (!contentType.startsWith("audio/")) {
      lastError = new SpeechServerError("provider-error", SPEECH_MESSAGES["provider-error"], 502);
      continue;
    }

    const audio = await response.arrayBuffer().catch(() => null);
    if (!audio || audio.byteLength === 0) {
      lastError = new SpeechServerError("provider-error", SPEECH_MESSAGES["provider-error"], 502);
      continue;
    }
    return { audio, contentType };
  }

  throw (
    lastError ?? new SpeechServerError("provider-error", SPEECH_MESSAGES["provider-error"], 502)
  );
}

/** Maps any thrown value to a client-safe error payload. */
export function describeSpeechFailure(error: unknown): {
  code: SpeechFailureCode;
  message: string;
  status: number;
} {
  if (error instanceof SpeechServerError) {
    return { code: error.code, message: error.message, status: error.status };
  }
  return {
    code: "provider-error",
    message: SPEECH_MESSAGES["provider-error"],
    status: 502,
  };
}
