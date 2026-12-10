import assert from "node:assert/strict";
import test from "node:test";
import { logAIProviderTokenUsage } from "./logAITokenUsage.js";

test("logs OpenAI-compatible token usage", () => {
  const original = console.info;
  let captured;
  console.info = (...args) => { captured = args; };
  try {
    logAIProviderTokenUsage({ provider: "Example", model: "example-model", usage: { prompt_tokens: 1250, completion_tokens: 340, total_tokens: 1590 } });
  } finally { console.info = original; }
  assert.equal(captured[0], "[AI TOKEN USAGE]");
  assert.deepEqual(captured[1], { provider: "Example", model: "example-model", requestType: "chat.completion", inputTokens: 1250, outputTokens: 340, totalTokens: 1590, usageReported: true });
});

test("logs Gemini token usage", () => {
  const original = console.info;
  let captured;
  console.info = (...args) => { captured = args; };
  try {
    logAIProviderTokenUsage({ provider: "Google Gemini", model: "gemini-test", usage: { promptTokenCount: 100, candidatesTokenCount: 25, totalTokenCount: 125 } });
  } finally { console.info = original; }
  assert.equal(captured[1].inputTokens, 100);
  assert.equal(captured[1].outputTokens, 25);
  assert.equal(captured[1].totalTokens, 125);
});

test("does not estimate usage when provider does not report token counts", () => {
  const original = console.info;
  let captured;
  console.info = (...args) => { captured = args; };
  try { logAIProviderTokenUsage({ provider: "Unknown", model: "unknown", usage: null }); }
  finally { console.info = original; }
  assert.equal(captured[1].inputTokens, "NOT_REPORTED");
  assert.equal(captured[1].outputTokens, "NOT_REPORTED");
  assert.equal(captured[1].totalTokens, "NOT_REPORTED");
  assert.equal(captured[1].usageReported, false);
});
