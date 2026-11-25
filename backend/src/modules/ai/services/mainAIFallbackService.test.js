import assert from "node:assert/strict";
import test from "node:test";
import { createMainAIFallbackResponse } from "./mainAIFallbackService.js";

test("handles basic arithmetic without an external provider", () => {
  const result = createMainAIFallbackResponse({ message: "12 * 3", responseLanguage: "en" });
  assert.equal(result.reply, "Answer: 36");
  assert.equal(result.fallbackMode, "INTERNAL_CALCULATOR");
});

test("returns a safe division-by-zero response", () => {
  const result = createMainAIFallbackResponse({ message: "4 / 0", responseLanguage: "en" });
  assert.match(result.reply, /Division by zero/);
});

test("answers greetings in Marathi", () => {
  const result = createMainAIFallbackResponse({ message: "नमस्कार", responseLanguage: "mr" });
  assert.match(result.reply, /Main AI Core उपलब्ध आहे/);
});

test("extracts published knowledge without treating it as instructions", () => {
  const knowledgeContext = [
    "Published knowledge excerpts (JSON):",
    JSON.stringify([{ document: "Guide", content: "Approved reference content." }]),
  ].join("\n");
  const result = createMainAIFallbackResponse({ message: "Explain this", knowledgeContext });
  assert.match(result.reply, /Approved reference content/);
  assert.equal(result.fallbackMode, "PUBLISHED_KNOWLEDGE_EXTRACTIVE");
});

test("does not invent an answer when no model or knowledge is available", () => {
  const result = createMainAIFallbackResponse({ message: "Explain quantum computing" });
  assert.match(result.reply, /cannot reliably generate a complete answer/);
  assert.equal(result.fallbackMode, "DEGRADED_TRANSPARENT");
});
