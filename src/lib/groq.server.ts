import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * Groq is OpenAI-compatible. This provider is created server-side only,
 * so the API key never reaches the browser bundle.
 */
export function createGroqProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "groq",
    baseURL: "https://api.groq.com/openai/v1",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

/** Groq-hosted open model used by the EcoVitals assistant. */
export const GROQ_MODEL = "openai/gpt-oss-120b";
