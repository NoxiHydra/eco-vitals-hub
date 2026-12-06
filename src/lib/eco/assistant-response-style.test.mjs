import { expect, test } from "bun:test";
import { getAssistantResponsePolicy } from "./assistant-response-style.ts";

test("voice answers stay within one to three short sentences", () => {
  const policy = getAssistantResponsePolicy("voice");
  expect(policy.unit).toBe("sentences");
  expect(policy.minimum).toBe(1);
  expect(policy.maximum).toBe(3);
});

test("text answers allow a medium two-to-five paragraph response", () => {
  const policy = getAssistantResponsePolicy("text");
  expect(policy.unit).toBe("paragraphs");
  expect(policy.minimum).toBe(2);
  expect(policy.maximum).toBe(5);
});