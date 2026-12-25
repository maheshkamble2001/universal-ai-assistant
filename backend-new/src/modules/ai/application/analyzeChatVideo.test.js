import test from "node:test";
import assert from "node:assert/strict";
import { analyzeChatVideo } from "./analyzeChatVideo.js";

const video = { fileName: "clip.mp4", mimeType: "video/mp4", data: "ZGF0YQ==", sizeBytes: 4 };

test("sends video to the provider and returns a text document for Main AI", async () => {
  const calls = [];
  const result = await analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async (input) => { calls.push(input); return { analysis: "A person walks into a room.", provider: "Google Gemini", model: "gemini-2.5-flash" }; } },
    responseLanguage: "mr",
  });
  assert.deepEqual(calls, [{ data: video.data, mimeType: video.mimeType, responseLanguage: "mr" }]);
  assert.equal(result.analysis, "A person walks into a room.");
  assert.deepEqual(result.document, { fileName: "clip.mp4", mimeType: "text/plain", text: "A person walks into a room.", inputType: "video_analysis" });
});

test("returns null when no video is supplied", async () => {
  assert.equal(await analyzeChatVideo({ mainAIService: {} }), null);
});

test("requires a Main AI video analysis service for supplied video", async () => {
  await assert.rejects(analyzeChatVideo({ video, mainAIService: {} }), /Main AI video analysis service is required/);
});

test("records analysis lifecycle and provider metadata", async () => {
  const events = [];
  await analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async () => ({ analysis: "Scene summary.", provider: "Google Gemini", model: "gemini-2.5-flash" }) },
    recordEvent: async (...args) => events.push(args),
  });
  assert.deepEqual(events.map(([action, outcome]) => [action, outcome]), [
    ["ai.chat.video.analysis_started", "STARTED"],
    ["ai.chat.video.analysis_extracted", "SUCCESS"],
  ]);
  assert.equal(events[1][2].provider, "Google Gemini");
});

test("records failure and rethrows provider errors", async () => {
  const events = [];
  const failure = Object.assign(new Error("provider unavailable"), { code: "AI_VIDEO_ANALYSIS_FAILED" });
  await assert.rejects(analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async () => { throw failure; } },
    recordEvent: async (...args) => events.push(args),
  }), (error) => error === failure);
  assert.equal(events.at(-1)[0], "ai.chat.video.analysis_failed");
});

test("audit failures do not interrupt successful analysis", async () => {
  const result = await analyzeChatVideo({
    video,
    mainAIService: { analyzeVideo: async () => ({ analysis: "A car is moving.", provider: "Google Gemini", model: "gemini-2.5-flash" }) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.equal(result.analysis, "A car is moving.");
});
