import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeUniversalAIInput,
  UNIVERSAL_INPUT_LIMITS,
} from "./universalInputIntake.js";

const validFile = (overrides = {}) => ({
  id: "file_123",
  name: "photo.png",
  mimeType: "image/png",
  sizeBytes: 1024,
  storageRef: "stored_123",
  ...overrides,
});

test("normalizes text-only input into the provider-neutral contract", () => {
  const result = normalizeUniversalAIInput({ text: "  Hello Aether  " });
  assert.equal(result.success, true);
  assert.equal(result.data.schemaVersion, "1.0");
  assert.equal(result.data.text, "Hello Aether");
  assert.deepEqual(result.data.modalities, ["text"]);
  assert.equal(result.data.readyForTextOnlyModel, true);
});

test("preserves structured JSON data without mutating the caller input", () => {
  const structuredData = { rows: [{ id: 1, active: true }] };
  const result = normalizeUniversalAIInput({ structuredData });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.structuredData, structuredData);
  assert.notEqual(result.data.structuredData, structuredData);
  assert.deepEqual(result.data.modalities, ["structured"]);
});

test("classifies image, audio, video, and document file references", () => {
  const result = normalizeUniversalAIInput({
    files: [
      validFile(),
      validFile({ id: "audio_1", name: "voice.ogg", mimeType: "audio/ogg", storageRef: "stored_audio" }),
      validFile({ id: "video_1", name: "clip.mp4", mimeType: "video/mp4", storageRef: "stored_video" }),
      validFile({ id: "doc_1", name: "report.pdf", mimeType: "application/pdf", storageRef: "stored_doc" }),
    ],
  });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.modalities, ["image", "audio", "video", "document"]);
  assert.equal(result.data.requiresAdditionalProcessing, true);
  assert.equal(result.data.readyForTextOnlyModel, false);
  assert.ok(result.data.files.every((file) => file.processingStatus === "PENDING_PROCESSOR"));
});

test("normalizes public HTTP and HTTPS URLs and removes fragments", () => {
  const result = normalizeUniversalAIInput({
    urls: ["https://example.com/article#section", "http://example.org/resource"],
  });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.urls.map((item) => item.url), [
    "https://example.com/article",
    "http://example.org/resource",
  ]);
  assert.equal(result.data.requiresAdditionalProcessing, true);
});

test("rejects empty input and non-object input", () => {
  assert.equal(normalizeUniversalAIInput({}).errors[0].code, "EMPTY_INPUT");
  assert.equal(normalizeUniversalAIInput("hello").errors[0].code, "INVALID_INPUT");
});

test("rejects unsupported MIME types rather than guessing from file names", () => {
  const result = normalizeUniversalAIInput({
    files: [validFile({ name: "photo.png", mimeType: "application/x-unknown" })],
  });
  assert.equal(result.success, false);
  assert.ok(result.errors.some((error) => error.code === "UNSUPPORTED_MIME_TYPE"));
});

test("rejects unsafe file names and path-like storage references", () => {
  const result = normalizeUniversalAIInput({
    files: [validFile({ name: "../secret.png", storageRef: "../secret" })],
  });
  assert.equal(result.success, false);
  assert.ok(result.errors.some((error) => error.code === "INVALID_FILE_NAME"));
  assert.ok(result.errors.some((error) => error.code === "INVALID_STORAGE_REFERENCE"));
});

test("enforces per-file and aggregate file size limits", () => {
  const tooLarge = normalizeUniversalAIInput({
    files: [validFile({ sizeBytes: UNIVERSAL_INPUT_LIMITS.maxFileBytes + 1 })],
  });
  assert.ok(tooLarge.errors.some((error) => error.code === "INVALID_FILE_SIZE"));

  const totalTooLarge = normalizeUniversalAIInput({
    files: Array.from({ length: 5 }, (_, index) =>
      validFile({
        id: `large_${index}`,
        storageRef: `large_storage_${index}`,
        sizeBytes: UNIVERSAL_INPUT_LIMITS.maxFileBytes,
      })),
  });
  assert.ok(totalTooLarge.errors.some((error) => error.code === "TOTAL_FILE_SIZE_EXCEEDED"));
});

test("enforces maximum number of file and URL references", () => {
  const files = Array.from({ length: UNIVERSAL_INPUT_LIMITS.maxItems + 1 }, (_, index) =>
    validFile({ id: `file_${index}`, storageRef: `storage_${index}` }));
  const result = normalizeUniversalAIInput({ files });
  assert.ok(result.errors.some((error) => error.code === "TOO_MANY_INPUT_ITEMS"));
});

test("rejects localhost, private-network, credential-bearing, and non-http URLs", () => {
  const result = normalizeUniversalAIInput({
    urls: [
      "http://localhost/admin",
      "http://192.168.1.10/private",
      "https://user:pass@example.com/private",
      "file:///etc/passwd",
      "not-a-url",
    ],
  });
  assert.equal(result.success, false);
  assert.equal(result.errors.filter((error) => error.code === "UNSAFE_URL").length, 4);
  assert.equal(result.errors.filter((error) => error.code === "INVALID_URL").length, 1);
});

test("rejects text and structured data beyond their configured limits", () => {
  const textResult = normalizeUniversalAIInput({
    text: "x".repeat(UNIVERSAL_INPUT_LIMITS.maxTextCharacters + 1),
  });
  assert.ok(textResult.errors.some((error) => error.code === "INVALID_TEXT"));

  const dataResult = normalizeUniversalAIInput({
    structuredData: { value: "x".repeat(UNIVERSAL_INPUT_LIMITS.maxStructuredDataBytes) },
  });
  assert.ok(dataResult.errors.some((error) => error.code === "STRUCTURED_DATA_TOO_LARGE"));
});

test("does not claim that files or URLs have already been parsed or fetched", () => {
  const result = normalizeUniversalAIInput({
    text: "Summarize this",
    files: [validFile()],
    urls: ["https://example.com"],
  });
  assert.equal(result.success, true);
  assert.equal(result.data.files[0].processingStatus, "PENDING_PROCESSOR");
  assert.equal(result.data.urls[0].processingStatus, "PENDING_FETCH_POLICY");
});

test("rejects non-string text without throwing", () => {
  const result = normalizeUniversalAIInput({ text: 42 });
  assert.equal(result.success, false);
  assert.ok(result.errors.some((error) => error.code === "INVALID_TEXT"));
});


test("classifies existing Chat API multimodal request fields without mutating payloads", async () => {
  const { classifyUniversalChatRequest } = await import("./universalInputIntake.js");
  const body = {
    message: "  Explain this  ",
    images: [{ fileName: "diagram.png" }],
    documents: [{ fileName: "report.pdf" }, { fileName: "notes.docx" }],
    audio: { fileName: "voice.webm" },
    websiteUrl: "https://example.com",
  };
  const before = structuredClone(body);
  const result = classifyUniversalChatRequest(body);
  assert.equal(result.success, true);
  assert.deepEqual(result.modalities, ["image", "document", "audio", "text", "external_reference"]);
  assert.deepEqual(result.counts, { image: 1, document: 2, audio: 1, text: 1, external_reference: 1 });
  assert.equal(result.itemCount, 6);
  assert.equal(result.hasMixedModalities, true);
  assert.deepEqual(body, before);
});

test("classifies an empty or invalid Chat API request safely", async () => {
  const { classifyUniversalChatRequest } = await import("./universalInputIntake.js");
  assert.deepEqual(classifyUniversalChatRequest({}).modalities, []);
  assert.equal(classifyUniversalChatRequest(null).success, false);
});
