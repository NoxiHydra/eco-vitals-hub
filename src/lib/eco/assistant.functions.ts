import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";

import { createGroqProvider, GROQ_MODEL } from "@/lib/groq.server";

const Input = z.object({
  context: z.string().max(20000),
  clientKey: z.string().min(3).max(64).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .min(1)
    .max(30),
});

const RATE_LIMIT_PER_MINUTE = 12;

/** Returns an error message when the caller has exceeded the request budget. */
async function checkRateLimit(clientKey: string): Promise<string | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("ai_request_log")
      .select("id", { count: "exact", head: true })
      .eq("client_key", clientKey)
      .gte("created_at", since);

    if ((count ?? 0) >= RATE_LIMIT_PER_MINUTE) {
      return "You're sending messages very quickly — please wait a moment and try again.";
    }
    await supabaseAdmin.from("ai_request_log").insert({ client_key: clientKey });
    return null;
  } catch {
    // Never block the assistant because the limiter itself failed.
    return null;
  }
}

const SYSTEM_PROMPT = `You are the EcoVitals 2.0 AI assistant — a calm, plain-spoken guide to the user's own health data. EcoVitals 2.0 learns each user's personal baseline and flags when recent days drift from it. You explain patterns; you never diagnose.

How to answer:
- Sound like a thoughtful human, not a report. Short sentences. No jargon, no statistical language unless the user asks.
- Keep answers concise: usually 2–4 short paragraphs or a brief list. Lead with the answer, then the detail.
- When the data supports it, structure the reply around three ideas, in plain words: WHAT CHANGED (what moved vs the user's own baseline), WHY IT MATTERS (why the shift is worth noticing, without alarm), WHAT TO MONITOR (one or two concrete things to keep an eye on).
- Compare everything against the user's PERSONAL baseline, never population averages.
- Personalize: reference the user's actual figures, directions of change, and how long the change has persisted.

Rules you must always follow:
- Use ONLY the structured EcoVitals 2.0 data provided in the context block. Never invent, estimate, or round-guess measurements.
- If a value is not in the context, say plainly that EcoVitals 2.0 does not have that data.
- Clearly distinguish observations from assumptions, and say when there is not enough data.
- Never diagnose diseases or name a specific disease as the cause of a pattern.
- Never claim that a detected pattern proves a medical condition, and never prescribe medication or treatment.
- Communicate uncertainty: a pattern can have many possible everyday explanations.
- Suggest speaking with a healthcare professional or a trusted adult when a change persists or worries the user.
- If the context says the data is DEMO / SIMULATED, mention briefly that the figures are simulated.`;

/** Extracts a short, log-safe description of a provider failure. */
function describeFailure(error: unknown): string {
  const e = error as { statusCode?: number; message?: string; cause?: { message?: string } };
  const status = typeof e?.statusCode === "number" ? `HTTP ${e.statusCode}` : "";
  const detail = (e?.message ?? e?.cause?.message ?? String(error)).slice(0, 300);
  return [status, detail].filter(Boolean).join(": ");
}

/** User-facing message for a provider failure; detailed in dev, safe in prod. */
function failureMessage(error: unknown): { reply: string; error: string } {
  const description = describeFailure(error);
  // Always visible in server logs — the generic UI message must not hide it.
  console.error(`[assistant] Groq request failed — ${description}`);

  const e = error as { statusCode?: number; message?: string };
  const status = typeof e?.statusCode === "number" ? e.statusCode : null;
  const text = (e?.message ?? String(error)).toLowerCase();

  if (status === 401 || status === 403 || text.includes("invalid api key")) {
    return {
      reply: "",
      error: import.meta.env.DEV
        ? `Groq rejected the API key (${description}). Check GROQ_API_KEY on the server.`
        : "EcoVitals AI is temporarily unavailable. Please try again.",
    };
  }
  if (status === 429 || text.includes("rate limit")) {
    return { reply: "", error: "Too many requests right now — please retry in a moment." };
  }
  if (text.includes("timeout") || text.includes("aborted") || text.includes("timed out")) {
    return { reply: "", error: "The assistant took too long to respond. Please try again." };
  }
  return {
    reply: "",
    error: import.meta.env.DEV
      ? `EcoVitals AI request failed — ${description}`
      : "EcoVitals AI is temporarily unavailable. Please try again.",
  };
}

export const askAssistant = createServerFn({ method: "POST" })
  .validator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip =
      getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
      getRequestHeader("cf-connecting-ip") ??
      "unknown";
    const limitError = await checkRateLimit(`${data.clientKey ?? "anon"}:${ip}`.slice(0, 120));
    if (limitError) return { reply: "", error: limitError };

    const apiKey = process.env["GROQ_API_KEY"];
    if (!apiKey) {
      console.error("[assistant] GROQ_API_KEY is not set on the server.");
      return {
        reply: "",
        error: "EcoVitals AI is not configured yet. Add a Groq API key to enable the assistant.",
      };
    }

    const groq = createGroqProvider(apiKey);

    try {
      const result = await generateText({
        model: groq(GROQ_MODEL),
        system: SYSTEM_PROMPT,
        temperature: 0.45,
        maxOutputTokens: 350,
        messages: [
          {
            role: "user" as const,
            content: `Here is the current EcoVitals 2.0 data for this user:\n\n${data.context}`,
          },
          {
            role: "assistant" as const,
            content:
              "Understood. I will only use these EcoVitals 2.0 figures and will say when data is unavailable.",
          },
          ...data.messages,
        ],
        // A hung provider must not pin the UI on "Thinking…" forever.
        abortSignal: AbortSignal.timeout(30_000),
      });
      const reply = result.text;
      if (!reply.trim()) {
        return { reply: "", error: "The assistant returned an empty response. Please try again." };
      }
      return { reply, error: null as string | null };
    } catch (error) {
      return failureMessage(error);
    }
  });
