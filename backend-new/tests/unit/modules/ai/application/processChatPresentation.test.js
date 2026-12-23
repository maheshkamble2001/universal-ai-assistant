import test from "node:test";
import assert from "node:assert/strict";
import { parseChatPresentation, extractChatPresentation } from "../../../../../src/modules/ai/application/processChatPresentation.js";

const validPresentation = (bytes = Buffer.from("pptx")) => ({
  valid: true, fileName: "deck.pptx",
  mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  bytes,
});

test("validates PPTX input and preserves metadata and lifecycle events", async () => {
  const events = [];
  const result = await parseChatPresentation({
    rawPresentation: {},
    parseInput: () => validPresentation(),
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.fileName, "deck.pptx");
  assert.equal(result.sizeBytes, 4);
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.presentation.received", "ai.chat.presentation.validated",
  ]);
});

test("rejects unsupported presentation types and files over 15 MB", async () => {
  await assert.rejects(
    parseChatPresentation({ rawPresentation: {}, parseInput: () => ({ ...validPresentation(), valid: false }) }),
    (error) => error.code === "CHAT_PRESENTATION_TYPE_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    parseChatPresentation({ rawPresentation: {}, parseInput: () => validPresentation(Buffer.alloc(15 * 1024 * 1024 + 1)) }),
    (error) => error.code === "CHAT_PRESENTATION_TOO_LARGE" && error.statusCode === 413,
  );
  assert.equal(await parseChatPresentation({ rawPresentation: null }), null);
});

test("extracts slide text and embedded images while preserving metrics and events", async () => {
  const events = [];
  const result = await extractChatPresentation({
    presentation: { fileName: "deck.pptx", bytes: Buffer.from("pptx"), sizeBytes: 4 },
    extractContent: () => ({
      text: "slide text", slideCount: 2, notesCount: 1, mediaCount: 1,
      extractedImageCount: 1, skippedImageCount: 0, extractedImageBytes: 3,
      expandedBytes: 10, extractedCharacters: 10,
      images: [{ fileName: "slide.png", mimeType: "image/png", data: "abc", sizeBytes: 3, slideNumber: 1, altText: "Chart" }],
    }),
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.presentation.text.includes("slide text"), true);
  assert.equal(result.presentation.text.includes("Slide 1: embedded image 1 (description: Chart)."), true);
  assert.equal(result.presentation.metrics.extractedImageCount, 1);
  assert.equal(result.totalImageBytes, 3);
  assert.equal(result.totalExtractedChars, 10);
  assert.equal(result.images[0].source, "presentation");
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.presentation.extraction_started",
    "ai.chat.presentation.image_extracted",
    "ai.chat.presentation.extracted",
  ]);
});

test("enforces image slots, image byte limits, extracted text and total attachment limits", async () => {
  const presentation = { fileName: "deck.pptx", bytes: Buffer.from("x"), sizeBytes: 1 };
  const extractContent = () => ({
    text: "x", skippedImageCount: 0, images: [
      { fileName: "a.png", mimeType: "image/png", sizeBytes: 6, slideNumber: 1 },
      { fileName: "b.png", mimeType: "image/png", sizeBytes: 2, slideNumber: 2 },
    ],
  });
  const limited = await extractChatPresentation({
    presentation: { ...presentation }, images: [{ fileName: "existing.png" }],
    maxImages: 2, maxImageBytes: 5, extractContent,
  });
  assert.equal(limited.images.length, 2);
  assert.equal(limited.totalImageBytes, 2);
  assert.equal(limited.presentation.metrics.skippedImageCount, 1);

  await assert.rejects(
    extractChatPresentation({ presentation: { ...presentation }, totalExtractedChars: 100_000, extractContent }),
    (error) => error.code === "CHAT_PRESENTATION_TEXT_TOO_LARGE" && error.statusCode === 413,
  );
  await assert.rejects(
    extractChatPresentation({ presentation: { ...presentation }, totalOtherAttachmentBytes: 40 * 1024 * 1024, extractContent: () => ({ text: "", images: [], skippedImageCount: 0 }) }),
    (error) => error.code === "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE" && error.statusCode === 413,
  );
});

test("keeps audit failures best-effort and preserves extractor failures", async () => {
  await assert.rejects(
    extractChatPresentation({
      presentation: { fileName: "deck.pptx", bytes: Buffer.from("x"), sizeBytes: 1 },
      extractContent: () => { throw new Error("extractor unavailable"); },
      recordEvent: async () => { throw new Error("audit unavailable"); },
    }),
    (error) => error.code === "CHAT_PRESENTATION_EXTRACTION_FAILED" && error.message === "extractor unavailable",
  );
});
