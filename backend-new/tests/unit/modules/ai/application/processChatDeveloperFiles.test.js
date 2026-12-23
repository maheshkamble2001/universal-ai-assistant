import test from "node:test";
import assert from "node:assert/strict";
import { processChatDeveloperFiles } from "../../../../../src/modules/ai/application/processChatDeveloperFiles.js";

const validInput = (overrides = {}) => ({
  typeValid: true, fileName: "src/index.js", safeRelativePath: "src/index.js",
  bytes: Buffer.from("code"), isBase64Valid: true, ...overrides,
});

test("extracts developer files and preserves safe paths, metadata and lifecycle events", async () => {
  const events = [];
  const result = await processChatDeveloperFiles({
    rawDeveloperFiles: [{}], developerFilesProvided: true, totalExtractedChars: 3,
    parseInput: () => validInput(), extractFile: () => "const x = 1;",
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.totalDeveloperFileBytes, 4);
  assert.equal(result.totalExtractedChars, 15);
  assert.deepEqual(result.developerFiles[0], {
    fileName: "src/index.js", mimeType: "application/octet-stream",
    text: "const x = 1;", sizeBytes: 4, inputType: "developer_file",
  });
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.developer_file.received", "ai.chat.developer_file.validated",
    "ai.chat.developer_file.extraction_started", "ai.chat.developer_file.extracted",
  ]);
});

test("rejects invalid count and unsupported file types with existing error codes", async () => {
  await assert.rejects(
    processChatDeveloperFiles({ rawDeveloperFiles: [], developerFilesProvided: true }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_COUNT_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatDeveloperFiles({ rawDeveloperFiles: [{}], parseInput: () => validInput({ typeValid: false }) }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_TYPE_INVALID" && error.statusCode === 400,
  );
});

test("rejects malformed, oversized and over-count file payloads", async () => {
  await assert.rejects(
    processChatDeveloperFiles({ rawDeveloperFiles: [{}], parseInput: () => validInput({ isBase64Valid: false }) }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_TOO_LARGE" && error.statusCode === 413,
  );
  await assert.rejects(
    processChatDeveloperFiles({ rawDeveloperFiles: [{}], parseInput: () => validInput({ bytes: Buffer.alloc(2 * 1024 * 1024 + 1) }) }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_TOO_LARGE" && error.statusCode === 413,
  );
  await assert.rejects(
    processChatDeveloperFiles({ rawDeveloperFiles: Array(51).fill({}), developerFilesProvided: true }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_COUNT_INVALID",
  );
});

test("rejects combined byte and extracted text limits", async () => {
  await assert.rejects(
    processChatDeveloperFiles({
      rawDeveloperFiles: [{}, {}],
      parseInput: (_item, index) => validInput({ bytes: Buffer.alloc(11 * 1024 * 1024), fileName: `file-${index}.js` }),
    }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_TOO_LARGE" && error.statusCode === 413,
  );
  await assert.rejects(
    processChatDeveloperFiles({
      rawDeveloperFiles: [{}], totalExtractedChars: 99_995,
      parseInput: () => validInput(), extractFile: () => "123456",
    }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_TEXT_TOO_LARGE" && error.statusCode === 413,
  );
});

test("keeps audit failures best-effort and preserves extraction failures", async () => {
  await assert.rejects(
    processChatDeveloperFiles({
      rawDeveloperFiles: [{}], parseInput: () => validInput(),
      extractFile: () => { throw new Error("UTF-8 decoder failed"); },
      recordEvent: async () => { throw new Error("audit unavailable"); },
    }),
    (error) => error.code === "CHAT_DEVELOPER_FILE_EXTRACTION_FAILED" && error.message === "UTF-8 decoder failed",
  );
});
