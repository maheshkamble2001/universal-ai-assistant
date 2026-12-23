import test from "node:test";
import assert from "node:assert/strict";
import { processChatVideo } from "../../../../../src/modules/ai/application/processChatVideo.js";

const validVideo = (bytes = Buffer.from("video")) => ({
  fileName: "clip.mp4",
  parsed: {
    mimeType: "video/mp4",
    encoded: bytes.toString("base64"),
    bytes,
    isBase64Valid: true,
    signatureValid: true,
  },
});

test("validates video input and preserves output metadata and lifecycle events", async () => {
  const events = [];
  const video = await processChatVideo({
    rawVideo: {},
    parseInput: () => validVideo(),
    recordEvent: async (...args) => events.push(args),
  });
  assert.deepEqual(video, {
    fileName: "clip.mp4",
    mimeType: "video/mp4",
    data: Buffer.from("video").toString("base64"),
    sizeBytes: 5,
  });
  assert.deepEqual(events.map(([action]) => action), [
    "ai.chat.video.received",
    "ai.chat.video.validated",
  ]);
});

test("returns null when no video input is supplied", async () => {
  assert.equal(await processChatVideo({}), null);
});

test("rejects unsupported video and unavailable analysis", async () => {
  await assert.rejects(
    processChatVideo({ rawVideo: {}, parseInput: () => ({ fileName: "clip.mp4", parsed: null }) }),
    (error) => error.code === "CHAT_VIDEO_TYPE_INVALID" && error.statusCode === 400,
  );
  await assert.rejects(
    processChatVideo({ rawVideo: {}, parseInput: () => validVideo(), canAnalyze: false }),
    (error) => error.code === "CHAT_VIDEO_TYPE_INVALID" && error.statusCode === 400,
  );
});

test("rejects invalid Base64, mismatched signatures and empty video", async () => {
  for (const parsed of [
    { ...validVideo().parsed, isBase64Valid: false },
    { ...validVideo().parsed, signatureValid: false },
    { ...validVideo(Buffer.alloc(0)).parsed },
  ]) {
    await assert.rejects(
      processChatVideo({ rawVideo: {}, parseInput: () => ({ fileName: "clip.mp4", parsed }) }),
      (error) => error.code === "CHAT_VIDEO_SIGNATURE_INVALID" && error.statusCode === 400,
    );
  }
});

test("rejects video larger than 10 MB", async () => {
  await assert.rejects(
    processChatVideo({
      rawVideo: {},
      parseInput: () => validVideo(Buffer.alloc(10 * 1024 * 1024 + 1)),
    }),
    (error) => error.code === "CHAT_VIDEO_TOO_LARGE" && error.statusCode === 413,
  );
});

test("keeps audit failures best-effort", async () => {
  const video = await processChatVideo({
    rawVideo: {},
    parseInput: () => validVideo(),
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(video.fileName, "clip.mp4");
});
