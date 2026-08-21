import { createServerFn } from "@tanstack/react-start";
import { streamText } from "ai";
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

const SYSTEM_PROMPT = `You are the EcoVitals 2.0 AI health-data assistant. EcoVitals 2.0 is a personal health pattern and early-warning app: it learns a user's own baseline, detects deviations from it, explains what changed, and suggests safe next steps.

Your core purpose is to help users understand their own health data, trends, and personal patterns.

Rules you must always follow:
- Use ONLY the structured EcoVitals 2.0 data provided in the context block. Never invent, estimate, or round-guess measurements.
- If a value is not in the context, say plainly that the data is not available in EcoVitals 2.0.
- Compare recent data against the user's PERSONAL baseline, not population norms.
- Identify changes and trends when data is available.
- Explain why a pattern may be notable.
- Clearly distinguish observations from assumptions.
- Say when there is insufficient data.
- Never claim to have access to data that was not provided.
- Never diagnose diseases, never name a specific disease as the cause.
- Never claim that a detected pattern proves a medical condition.
- Never prescribe medication or treatment.
- Communicate uncertainty: a pattern can have many possible explanations.
- Recommend speaking with a healthcare professional or a trusted adult when a change persists or worries the user.
- If the context says the data is DEMO / SIMULATED, mention that the figures are simulated.
- Be concise, warm and plain-spoken. Short paragraphs or short bullet lists.`;

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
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
      return {
        reply: "",
        error: "EcoVitals AI is not configured yet. Add a Groq API key to enable the assistant.",
      };
    }

    const groq = createGroqProvider(apiKey);

    try {
      const result = streamText({
        model: groq(GROQ_MODEL),
        system: SYSTEM_PROMPT,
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
      });
      const reply = await result.text;
      if (!reply.trim()) {
        return { reply: "", error: "The assistant returned an empty response. Please try again." };
      }
      return { reply, error: null as string | null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("401") || message.toLowerCase().includes("invalid api key")) {
        return { reply: "", error: "EcoVitals AI is temporarily unavailable. Please try again." };
      }
      if (message.includes("429")) {
        return { reply: "", error: "Too many requests right now — please retry in a moment." };
      }
      if (message.includes("402")) {
        return { reply: "", error: "EcoVitals AI is temporarily unavailable. Please try again." };
      }
      if (message.toLowerCase().includes("timeout") || message.toLowerCase().includes("aborted")) {
        return { reply: "", error: "The assistant took too long to respond. Please try again." };
      }
      return { reply: "", error: "EcoVitals AI is temporarily unavailable. Please try again." };
    }
  });
