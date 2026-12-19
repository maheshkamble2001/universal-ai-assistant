import assert from "node:assert/strict";
import test from "node:test";
import { buildClaudeHaikuTaskRequest, createClaudeHaikuTaskUtilityService, CLAUDE_HAIKU_TASK_UTILITIES } from "./claudeHaikuTaskUtilities.js";

test("lists reusable Claude-native task utilities", () => {
  const ids = CLAUDE_HAIKU_TASK_UTILITIES.map(({ id }) => id);
  for (const id of ["answer", "summarize", "analyze", "translate", "code_generate", "image_understanding", "pdf_analysis", "structured_extract", "tool_selection"]) assert.ok(ids.includes(id));
});

test("builds a Claude Haiku text request", () => {
  const request = buildClaudeHaikuTaskRequest({ taskId: "summarize", input: "Summarize this report." });
  assert.equal(request.model, "claude-haiku-5-5");
  assert.equal(request.messages[0].content, "Summarize this report.");
  assert.equal(request.thinking.type, "adaptive");
});

test("builds JSON schema output configuration", () => {
  const schema = { type: "object", properties: { title: { type: "string" } }, required: ["title"], additionalProperties: false };
  assert.deepEqual(buildClaudeHaikuTaskRequest({ taskId: "structured_extract", input: "Extract title", outputSchema: schema }).outputConfig, { format: { type: "json_schema", schema } });
});

test("accepts supported image/PDF blocks and rejects audio", () => {
  const image = buildClaudeHaikuTaskRequest({ taskId: "image_understanding", contentBlocks: [{ type: "image", source: { type: "base64", media_type: "image/png", data: "aGVsbG8=" } }] });
  assert.equal(image.messages[0].content[0].type, "image");
  const pdf = buildClaudeHaikuTaskRequest({ taskId: "pdf_analysis", contentBlocks: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: "JVBERi0x" } }] });
  assert.equal(pdf.messages[0].content[0].type, "document");
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", contentBlocks: [{ type: "audio", source: { type: "base64", media_type: "audio/wav", data: "aGVsbG8=" } }] }), /Only text, supported base64 image, and base64 PDF/);
});

test("rejects invalid task input, context, token budget and schema", () => {
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "unknown", input: "x" }), /Unknown Claude Haiku task/);
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", input: "x", context: [{ role: "system", content: "bad" }] }), /context/);
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", input: "x", maxTokens: 0 }), /maxTokens/);
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", input: "x", outputSchema: "invalid" }), /outputSchema/);
});

test("executes a task and normalizes text, JSON and usage", async () => {
  let captured;
  const service = createClaudeHaikuTaskUtilityService({ modelSetup: { generate: async (input) => {
    captured = input;
    return { id: "msg_1", stop_reason: "end_turn", content: [{ type: "text", text: "{\"title\":\"Aether\"}" }], usage: { input_tokens: 12, output_tokens: 8 } };
  } } });
  const result = await service.execute({ taskId: "structured_extract", input: "Extract title", outputSchema: { type: "object", properties: { title: { type: "string" } }, required: ["title"], additionalProperties: false } });
  assert.equal(captured.model, "claude-haiku-5-5");
  assert.deepEqual(result.parsed, { title: "Aether" });
  assert.equal(result.usage.output_tokens, 8);
});

test("covers micro through complex task levels with unique utility identifiers", () => {
  const ids = CLAUDE_HAIKU_TASK_UTILITIES.map(({ id }) => id);
  assert.equal(ids.length, 66);
  assert.equal(new Set(ids).size, ids.length);
  for (const level of ["micro", "small", "medium", "large", "complex"]) {
    assert.ok(CLAUDE_HAIKU_TASK_UTILITIES.some((task) => task.taskLevel === level), `Missing task level: ${level}`);
  }
  assert.ok(CLAUDE_HAIKU_TASK_UTILITIES.some((task) => task.id === "execution_blueprint" && task.taskLevel === "complex"));
  assert.ok(CLAUDE_HAIKU_TASK_UTILITIES.some((task) => task.id === "shorten" && task.taskLevel === "micro"));
});
