export type AssistantResponseMode = "text" | "voice";

export const ASSISTANT_RESPONSE_POLICIES = {
  text: {
    unit: "paragraphs",
    minimum: 2,
    maximum: 5,
    maxOutputTokens: 350,
  },
  voice: {
    unit: "sentences",
    minimum: 1,
    maximum: 3,
    maxOutputTokens: 140,
  },
} as const;

export function getAssistantResponsePolicy(mode: AssistantResponseMode) {
  return ASSISTANT_RESPONSE_POLICIES[mode];
}

export function getAssistantResponseInstruction(mode: AssistantResponseMode): string {
  const policy = getAssistantResponsePolicy(mode);
  if (mode === "voice") {
    return `Keep this spoken answer to ${policy.minimum}–${policy.maximum} short sentences. Use natural, direct language without markdown.`;
  }
  return `Keep this text answer medium-length: usually ${policy.minimum}–${policy.maximum} short paragraphs or concise bullets. Lead with the answer.`;
}