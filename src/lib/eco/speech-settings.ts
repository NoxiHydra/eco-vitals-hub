/**
 * Voice & speech preferences shared by the browser and the server.
 *
 * Which voices and languages exist is decided only by the TTS provider's own
 * voice list — nothing in this file hardcodes a voice or language. The helpers
 * here only normalize and label whatever the provider reports.
 */

export const VOICE_SPEED_LIMITS = { min: 0.7, max: 1.3, step: 0.05 } as const;

export interface VoiceSettings {
  /** Read AI answers aloud automatically in the assistant and Hands-Free Mode. */
  spokenEnabled: boolean;
  /** Language code reported by the voice catalog, e.g. "en-us". Empty = not chosen. */
  language: string;
  /** Voice id reported by the voice catalog. Empty = not chosen. */
  voice: string;
  /** Playback speed multiplier, clamped to VOICE_SPEED_LIMITS. */
  speed: number;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  spokenEnabled: true,
  language: "",
  voice: "",
  speed: 1,
};

export interface VoiceOption {
  id: string;
  label: string;
  language: string;
  languageLabel: string;
  gender?: string;
}

export interface LanguageOption {
  code: string;
  label: string;
  voiceCount: number;
}

export interface VoiceCatalog {
  configured: boolean;
  voices: VoiceOption[];
  languages: LanguageOption[];
  message?: string;
}

export type SpeechFailureCode =
  | "not-configured"
  | "voice-unavailable"
  | "invalid-input"
  | "rate-limited"
  | "network"
  | "provider-error"
  | "provider-auth"
  | "not-supported";

export const SPEECH_MESSAGES: Record<SpeechFailureCode, string> = {
  "not-configured":
    "The voice server isn't configured yet. Add KOKORO_TTS_URL on the server to turn on spoken replies.",
  "voice-unavailable":
    "That voice isn't available right now. Pick another voice in Voice & speech settings.",
  "invalid-input": "That phrase couldn't be read aloud. Try a shorter one.",
  "rate-limited": "The voice server is busy right now. Try again in a moment.",
  network: "Couldn't reach the voice service. Check your connection and try again.",
  "provider-error": "The voice server couldn't generate audio. Please try again.",
  "provider-auth": "The voice server rejected the request. Check the server's access key.",
  "not-supported": "This browser blocked audio playback. Tap the button again to allow sound.",
};

// Kokoro voice ids start with a language letter and a gender letter ("af_heart",
// "zfj_zjh" style). Only well-known prefixes are mapped; anything else keeps a
// neutral "x-…" code so the voice is still listed instead of hidden.
const KOKORO_LANGUAGE_CODES: Record<string, string> = {
  a: "en-us",
  b: "en-gb",
  e: "es",
  f: "fr-fr",
  h: "hi",
  i: "it",
  j: "ja",
  p: "pt-br",
  z: "zh",
};

const VOICE_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}(?:-[a-z0-9]{1,8}){0,2}$/;

function fallbackLanguageCode(letter: string): string {
  return KOKORO_LANGUAGE_CODES[letter] ?? `x-${letter}`;
}

/** Turns a provider language value ("a", "en_US", "en-us") into a stable code. */
export function normalizeLanguageCode(value: unknown): string {
  if (typeof value !== "string") return "";
  const raw = value.trim().toLowerCase().replace(/_/g, "-");
  if (!raw) return "";
  if (raw.length === 1 && /^[a-z]$/.test(raw)) {
    const mapped = fallbackLanguageCode(raw);
    return LANGUAGE_CODE_PATTERN.test(mapped) ? mapped : "";
  }
  if (!LANGUAGE_CODE_PATTERN.test(raw)) return "";
  return raw.slice(0, 32);
}

/** Human label for a language code, e.g. "en-us" → "English (United States)". */
export function languageLabel(code: string): string {
  if (!code) return "Unknown language";
  if (/^x-[a-z]$/i.test(code)) return `Language group ${code.slice(2).toUpperCase()}`;
  const [baseRaw = "", regionRaw = ""] = code.split("-");
  try {
    const baseName = new Intl.DisplayNames(["en"], { type: "language" }).of(baseRaw);
    if (baseName) {
      const label = baseName.charAt(0).toUpperCase() + baseName.slice(1);
      if (/^[a-z]{2}$/i.test(regionRaw)) {
        try {
          const regionName = new Intl.DisplayNames(["en"], { type: "region" }).of(
            regionRaw.toUpperCase(),
          );
          if (regionName) return `${label} (${regionName})`;
        } catch {
          /* region names unavailable — keep the language name */
        }
      }
      return label;
    }
  } catch {
    /* Intl.DisplayNames unavailable in this runtime */
  }
  return code.toUpperCase();
}

/** Display name, language and gender inferred from a provider voice id. */
export function parseVoiceId(id: string): { name: string; language: string; gender?: string } {
  let namePart = id;
  let language = "";
  let gender: string | undefined;

  const match = /^([a-z])([fm])_(.+)$/i.exec(id);
  if (match) {
    const langChar = (match[1] ?? "").toLowerCase();
    const genderChar = (match[2] ?? "").toLowerCase();
    language = normalizeLanguageCode(langChar);
    gender = genderChar === "f" ? "Female" : "Male";
    namePart = match[3] ?? id;
  }

  const name = namePart
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

  return { name: name || id, language, ...(gender ? { gender } : {}) };
}

export function isValidVoiceId(value: unknown): value is string {
  return typeof value === "string" && VOICE_ID_PATTERN.test(value.trim());
}

/** Clamp + snap speed to the supported slider steps. */
export function clampVoiceSpeed(value: unknown): number {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : 1;
  const clamped = Math.min(VOICE_SPEED_LIMITS.max, Math.max(VOICE_SPEED_LIMITS.min, numeric));
  const snapped =
    Math.round((clamped - VOICE_SPEED_LIMITS.min) / VOICE_SPEED_LIMITS.step) *
      VOICE_SPEED_LIMITS.step +
    VOICE_SPEED_LIMITS.min;
  return Number(Math.min(VOICE_SPEED_LIMITS.max, snapped).toFixed(2));
}

/** Never trusts stored/request data: fills defaults and rejects unknown shapes. */
export function sanitizeVoiceSettings(input: unknown): VoiceSettings {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const voice = isValidVoiceId(raw["voice"]) ? raw["voice"].trim() : "";
  const language =
    typeof raw["language"] === "string" ? normalizeLanguageCode(raw["language"]) : "";
  return {
    spokenEnabled:
      typeof raw["spokenEnabled"] === "boolean"
        ? raw["spokenEnabled"]
        : DEFAULT_VOICE_SETTINGS.spokenEnabled,
    language,
    voice,
    speed: clampVoiceSpeed(raw["speed"]),
  };
}

/** Reads a stored jsonb value; anything that isn't an object is ignored. */
export function asVoiceSettings(value: unknown): VoiceSettings | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return sanitizeVoiceSettings(value);
}

export function voiceSettingsEqual(a: VoiceSettings, b: VoiceSettings): boolean {
  return (
    a.spokenEnabled === b.spokenEnabled &&
    a.language === b.language &&
    a.voice === b.voice &&
    Math.abs(a.speed - b.speed) < 0.001
  );
}

const SAMPLE_SENTENCES: Record<string, string> = {
  en: "Hi, I'm Aurollis. This is how I'll read your health updates aloud.",
  es: "Hola, soy Aurollis. Así leeré tus novedades de salud en voz alta.",
  fr: "Bonjour, je suis Aurollis. Voici comment je lirai vos bilans de santé.",
  hi: "नमस्ते, मैं Aurollis हूँ। मैं आपकी सेहत की जानकारी ऐसे पढ़ूँगी।",
  it: "Ciao, sono Aurollis. Ecco come leggerò i tuoi aggiornamenti sulla salute.",
  pt: "Olá, sou a Aurollis. É assim que vou ler suas atualizações de saúde.",
  ja: "こんにちは、Aurollisです。健康の更新情報をこのように読み上げます。",
  zh: "你好，我是 Aurollis。我会这样朗读你的健康更新。",
};

/** Short sample sentence for the chosen language's voice test. */
export function sampleTextForLanguage(language: string): string {
  const base = language.split("-")[0]?.toLowerCase() ?? "en";
  return SAMPLE_SENTENCES[base] ?? SAMPLE_SENTENCES["en"] ?? "";
}
