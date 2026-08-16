import { createServerFn } from "@tanstack/react-start";
import { streamText } from "ai";
import { z } from "zod";

import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const Input = z.object({
  context: z.string(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .min(1),
});

const SYSTEM_PROMPT = `You are the EcoVitals assistant. EcoVitals is a personal health pattern and early-warning app: it learns a user's own baseline, detects deviations from it, explains what changed, and suggests safe next steps.

Rules you must always follow:
- Use ONLY the structured EcoVitals data provided in the context block. Never invent, estimate, or round-guess measurements.
- If a value is not in the context, say plainly that the data is not available in EcoVitals.
- Compare against the user's PERSONAL baseline, not population norms.
- Never diagnose, never name a specific disease as the cause, never prescribe medication or treatment.
- Communicate uncertainty: a pattern can have many possible explanations.
- Recommend speaking with a healthcare professional or a trusted adult when a change persists or worries the user.
- If the context says the data is DEMO / SIMULATED, mention that the figures are simulated.
- Be concise, warm and plain-spoken. Short paragraphs or short bullet lists.`;

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) {
      return { reply: "", error: "AI is not configured for this project yet." };
    }

    const gateway = createLovableAiGatewayProvider(apiKey);

    try {
      const result = streamText({
        model: gateway("google/gemini-3.6-flash"),
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: "user" as const,
            content: `Here is the current EcoVitals data for this user:\n\n${data.context}`,
          },
          {
            role: "assistant" as const,
            content:
              "Understood. I will only use these EcoVitals figures and will say when data is unavailable.",
          },
          ...data.messages,
        ],
      });
      const reply = await result.text;
      return { reply, error: null as string | null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("429")) {
        return { reply: "", error: "Too many requests right now — please retry in a moment." };
      }
      if (message.includes("402")) {
        return { reply: "", error: "AI credits are exhausted for this workspace." };
      }
      return { reply: "", error: "The assistant could not respond. Please try again." };
    }
  });