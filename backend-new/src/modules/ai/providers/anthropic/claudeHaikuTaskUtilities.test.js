import assert from "node:assert/strict";
import test from "node:test";
import {
  buildClaudeHaikuTaskRequest,
  createClaudeHaikuTaskUtilityService,
  CLAUDE_HAIKU_TASK_UTILITIES,
} from "../../../shared/utilities/claudeHaikuTaskUtilities.js";

test("exposes reusable task utilities for common Claude-native work", () => {
  const ids = CLAUDE_HAIKU_TASK_UTILITIES.map((item) => item.id);
  for (const id of ["answer", "summarize", "analyze", "translate", "code_generate", "code_review", "image_understanding", "pdf_analysis", "structured_extract", "tool_selection"]) {
    assert.ok(ids.includes(id), id);
  }
});

test("builds a Claude Haiku request for a normal text task", () => {
  const request = buildClaudeHaikuTaskRequest({ taskId: "summarize", input: "Summarize this report." });
  assert.equal(request.model, "claude-haiku-5-5");
  assert.equal(request.messages[0].content, "Summarize this report.");
  assert.equal(request.thinking.type, "adaptive");
});

test("builds schema-constrained JSON requests using the current output_config format", () => {
  const schema = {
    type: "object",
    properties: { title: { type: "string" } },
    required: ["title"],
    additionalProperties: false,
  };
  const request = buildClaudeHaikuTaskRequest({
    taskId: "structured_extract",
    input: "Extract the title.",
    outputSchema: schema,
  });
  assert.deepEqual(request.outputConfig, { format: { type: "json_schema", schema } });
});

test("accepts image and PDF blocks but rejects unsupported audio blocks", () => {
  const image = buildClaudeHaikuTaskRequest({
    taskId: "image_understanding",
    contentBlocks: [{ type: "image", source: { type: "base64", media_type: "image/png", data: "aGVsbG8=" } }],
  });
  assert.equal(image.messages[0].content[0].type, "image");

  const pdf = buildClaudeHaikuTaskRequest({
    taskId: "pdf_analysis",
    contentBlocks: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: "JVBERi0x" } }],
  });
  assert.equal(pdf.messages[0].content[0].type, "document");

  assert.throws(() => buildClaudeHaikuTaskRequest({
    taskId: "answer",
    contentBlocks: [{ type: "audio", source: { type: "base64", media_type: "audio/wav", data: "aGVsbG8=" } }],
  }), /Only text, supported base64 image, and base64 PDF/);
});

test("rejects unknown tasks, malformed context, invalid token budgets and invalid schemas", () => {
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "not-a-task", input: "x" }), /Unknown Claude Haiku task/);
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", input: "x", context: [{ role: "system", content: "bad" }] }), /context/);
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", input: "x", maxTokens: 0 }), /maxTokens/);
  assert.throws(() => buildClaudeHaikuTaskRequest({ taskId: "answer", input: "x", outputSchema: "not-json-schema" }), /outputSchema/);
});

test("executes a task and returns normalized text, parsed JSON and usage", async () => {
  let captured;
  const service = createClaudeHaikuTaskUtilityService({
    modelSetup: {
      generate: async (input) => {
        captured = input;
        return {
          id: "msg_1",
          stop_reason: "end_turn",
          content: [{ type: "text", text: "{\"title\":\"Aether\"}" }],
          usage: { input_tokens: 12, output_tokens: 8 },
        };
      },
    },
  });
  const result = await service.execute({
    taskId: "structured_extract",
    input: "Extract title",
    outputSchema: {
      type: "object",
      properties: { title: { type: "string" } },
      required: ["title"],
      additionalProperties: false,
    },
  });
  assert.equal(captured.model, "claude-haiku-5-5");
  assert.deepEqual(result.parsed, { title: "Aether" });
  assert.equal(result.usage.output_tokens, 8);
});
