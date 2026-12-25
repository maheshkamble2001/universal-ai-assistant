import test from "node:test";
import assert from "node:assert/strict";
import { processChatVideo } from "./processChatVideo.js";

const mp4 = Buffer.from("0000ftypisom0000video-payload").toString("base64");
const input = (data = mp4, fileName = "clip.mp4") => ({ fileName, dataUrl: `data:video/mp4;base64,${data}` });

test("accepts a valid MP4 and records receipt and validation", async () => {
  const events = [];
  const result = await processChatVideo({ rawVideo: input(), recordEvent: async (...args) => events.push(args) });
  assert.equal(result.fileName, "clip.mp4");
  assert.equal(result.mimeType, "video/mp4");
  assert.equal(result.data, mp4);
  assert.deepEqual(events.map(([action]) => action), ["ai.chat.video.received", "ai.chat.video.validated"]);
});

test("returns null when no video is supplied", async () => {
  assert.equal(await processChatVideo({}), null);
});

test("rejects unsupported MIME types", async () => {
  await assert.rejects(
    processChatVideo({ rawVideo: { fileName: "clip.mkv", dataUrl: "data:application/octet-stream;base64,AAAA" } }),
    (error) => error.code === "CHAT_VIDEO_TYPE_INVALID" && error.statusCode === 400,
  );
});

test("rejects invalid media signatures", async () => {
  const invalid = Buffer.from("not-an-mp4-file").toString("base64");
  await assert.rejects(processChatVideo({ rawVideo: input(invalid) }), (error) => error.code === "CHAT_VIDEO_SIGNATURE_INVALID");
});

test("rejects videos above the 10 MiB upload limit", async () => {
  const bytes = Buffer.alloc(10 * 1024 * 1024 + 1);
  Buffer.from("ftyp", "ascii").copy(bytes, 4);
  const oversized = bytes.toString("base64");
  await assert.rejects(processChatVideo({ rawVideo: input(oversized) }), (error) => error.code === "CHAT_VIDEO_TOO_LARGE" && error.statusCode === 413);
});

test("does not accept video when the analysis capability is unavailable", async () => {
  await assert.rejects(processChatVideo({ rawVideo: input(), canAnalyze: false }), (error) => error.code === "CHAT_VIDEO_TYPE_INVALID");
});

test("audit failures do not interrupt valid video processing", async () => {
  const result = await processChatVideo({ rawVideo: input(), recordEvent: async () => { throw new Error("audit unavailable"); } });
  assert.equal(result.mimeType, "video/mp4");
});
