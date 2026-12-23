import test from "node:test";
import assert from "node:assert/strict";
import { analyzeChatVideo } from "../../../../../src/modules/ai/application/analyzeChatVideo.js";

const video = { fileName: "clip.mp4", mimeType: "video/mp4", data: "dmlkZW8=", sizeBytes: 5 };

test("analyzes video and preserves document shape and lifecycle metadata", async () => {
  const events = [];
  const result = await analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async (input) => {
      assert.deepEqual(input, { data: video.data, mimeType: video.mimeType, responseLanguage: "en" });
      return { analysis: "A person walks.", provider: "anthropic", model: "claude-haiku-5-5" };
    } },
    responseLanguage: "en",
    recordEvent: async (...args) => events.push(args),
  });
  assert.equal(result.analysis, "A person walks.");
  assert.deepEqual(result.document, {
    fileName: "clip.mp4", mimeType: "text/plain", text: "A person walks.", inputType: "video_analysis",
  });
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.video.analysis_started", "STARTED"],
    ["ai.chat.video.analysis_extracted", "SUCCESS"],
  ]);
  assert.equal(events[1][2].provider, "anthropic");
  assert.equal(events[1][2].model, "claude-haiku-5-5");
});

test("returns null without video", async () => {
  assert.equal(await analyzeChatVideo({}), null);
});

test("records failure and rethrows the original analysis error", async () => {
  const events = [];
  const failure = Object.assign(new Error("analysis unavailable"), { code: "AI_VIDEO_UNAVAILABLE" });
  await assert.rejects(analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async () => { throw failure; } },
    recordEvent: async (...args) => events.push(args),
  }), (error) => error === failure);
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.video.analysis_started", "STARTED"],
    ["ai.chat.video.analysis_failed", "FAILURE"],
  ]);
  assert.equal(events[1][2].code, "AI_VIDEO_UNAVAILABLE");
});

test("keeps lifecycle audit failures best-effort", async () => {
  const result = await analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async () => ({ analysis: "ok" }) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(result.document.text, "ok");
});
