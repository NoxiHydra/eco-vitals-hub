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

/** Fast, currently-supported Groq model for an interactive assistant. */
export const GROQ_MODEL = "llama-3.3-70b-versatile";
