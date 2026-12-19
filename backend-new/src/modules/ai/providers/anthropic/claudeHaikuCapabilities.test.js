import assert from "node:assert/strict";
import test from "node:test";
import {
  CLAUDE_HAIKU_5_5_CAPABILITIES,
  classifyClaudeHaikuInput,
  isClaudeHaikuOutputBlockSupported,
} from "./claudeHaikuCapabilities.js";

test("declares Claude Haiku 5.5 as the capability target", () => {
  assert.equal(CLAUDE_HAIKU_5_5_CAPABILITIES.provider, "anthropic");
  assert.equal(CLAUDE_HAIKU_5_5_CAPABILITIES.model, "claude-haiku-5-5");
});

test("accepts text and JSON-serialized structured text", () => {
  assert.deepEqual(classifyClaudeHaikuInput({ kind: "text" }), {
    supported: true, inputType: "text", requiresConversion: false,
  });
  assert.deepEqual(classifyClaudeHaikuInput({ kind: "structured_text" }), {
    supported: true, inputType: "text", requiresConversion: true,
  });
});

test("accepts only documented image MIME families and PDF as direct files", () => {
  for (const mimeType of ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"]) {
    assert.equal(classifyClaudeHaikuInput({ mimeType }).supported, true, mimeType);
  }
});

test("rejects direct audio, video, office documents and unknown formats", () => {
  for (const mimeType of [
    "audio/mpeg",
    "audio/wav",
    "video/mp4",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/octet-stream",
  ]) {
    assert.equal(classifyClaudeHaikuInput({ mimeType }).supported, false, mimeType);
  }
});

test("accepts text and tool-use response blocks only", () => {
  assert.equal(isClaudeHaikuOutputBlockSupported("text"), true);
  assert.equal(isClaudeHaikuOutputBlockSupported("tool_use"), true);
  assert.equal(isClaudeHaikuOutputBlockSupported("image"), false);
  assert.equal(isClaudeHaikuOutputBlockSupported("audio"), false);
});

test("does not claim direct audio, video, URL fetching or file generation support", () => {
  const { input, output } = CLAUDE_HAIKU_5_5_CAPABILITIES;
  assert.equal(input.directAudio, false);
  assert.equal(input.directVideo, false);
  assert.equal(input.arbitraryUrlFetching, false);
  assert.equal(output.audio, false);
  assert.equal(output.video, false);
  assert.equal(output.generatedFiles, false);
});
