import test from "node:test";
import assert from "node:assert/strict";
import { processChatStructuredData } from "../../../../../src/modules/ai/application/processChatStructuredData.js";

const validInput = (overrides = {}) => ({
  fileName: "data.json", extension: ".json", mimeType: "application/json",
  bytes: Buffer.from("{}"), hasSupportedDataUrl: true, isBase64Valid: true, isJson: true, isXml: false,
  ...overrides,
});

test("parses structured data and preserves metadata and lifecycle events", async () => {
  const events = [];
  const result = await processChatStructuredData({
    rawStructuredData: [{}], structuredDataProvided: true, totalExtractedChars: 4,
    parseInput: () => validInput(),
    parseContent: () => ({ canonicalText: '{"ok":true}', metrics: { nodeCount: 2 } }),
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.totalStructuredDataBytes, 2);
  assert.equal(result.totalExtractedChars, 15);
  assert.deepEqual(result.structuredData[0], {
    fileName: "data.json", mimeType: "application/json", text: '{"ok":true}', sizeBytes: 2,
    inputType: "structured_data", format: "json", metrics: { nodeCount: 2 },
  });
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.structured_data.received", "ai.chat.structured_data.validated",
    "ai.chat.structured_data.parsing_started", "ai.chat.structured_data.parsed",
  ]);
});

test("rejects invalid count and unsupported types with existing error codes", async () => {
  await assert.rejects(
    processChatStructuredData({ rawStructuredData: [], structuredDataProvided: true }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_COUNT_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatStructuredData({ rawStructuredData: [{}], parseInput: () => validInput({ extension: ".csv" }) }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_TYPE_INVALID" && error.statusCode === 400,
  );
});

test("rejects malformed data, MIME mismatches and oversized files", async () => {
  await assert.rejects(
    processChatStructuredData({ rawStructuredData: [{}], parseInput: () => validInput({ isBase64Valid: false }) }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_INVALID",
  );
  await assert.rejects(
    processChatStructuredData({ rawStructuredData: [{}], parseInput: () => validInput({ isJson: false }) }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_MIME_MISMATCH",
  );
  await assert.rejects(
    processChatStructuredData({ rawStructuredData: [{}], parseInput: () => validInput({ bytes: Buffer.alloc(5 * 1024 * 1024 + 1) }) }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_TOO_LARGE" && error.statusCode === 413,
  );
});

test("rejects empty and over-limit canonical text", async () => {
  const options = { rawStructuredData: [{}], parseInput: () => validInput() };
  await assert.rejects(
    processChatStructuredData({ ...options, parseContent: () => ({ canonicalText: "", metrics: {} }) }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_TEXT_TOO_LARGE" && error.statusCode === 413,
  );
  await assert.rejects(
    processChatStructuredData({ ...options, totalExtractedChars: 99_995, parseContent: () => ({ canonicalText: "123456", metrics: {} }) }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_TEXT_TOO_LARGE" && error.statusCode === 413,
  );
});

test("keeps audit failures best-effort and preserves parser failures", async () => {
  await assert.rejects(
    processChatStructuredData({
      rawStructuredData: [{}], parseInput: () => validInput(),
      parseContent: () => { throw new Error("parser unavailable"); },
      recordEvent: async () => { throw new Error("audit unavailable"); },
    }),
    (error) => error.code === "CHAT_STRUCTURED_DATA_PARSE_FAILED" && error.message === "parser unavailable",
  );
});
