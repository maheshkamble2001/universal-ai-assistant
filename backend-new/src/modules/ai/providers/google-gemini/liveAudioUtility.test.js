import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiLiveAudioUtility } from "./liveAudioUtility.js";

function createSetup() {
  const calls = [];
  const callbacksSeen = [];
  let closed = false;
  const setup = {
    getStatus: () => ({ configured: true, available: true }),
    connectLive: async ({ callbacks, config }) => {
      callbacksSeen.push(callbacks);
      calls.push({ type: "connect", config });
      return {
        sendRealtimeInput: async (input) => { calls.push({ type: "input", input }); },
        sendClientContent: async (input) => { calls.push({ type: "content", input }); },
        close: async () => { closed = true; },
      };
    },
  };
  return { setup, calls, callbacksSeen, isClosed: () => closed };
}

test("Gemini Live voice conversation opens with audio input/output and transcription", async () => {
  const fake = createSetup();
  const utility = createGeminiLiveAudioUtility({ nativeAudioDialogSetup: fake.setup, liveTranscriptionSetup: fake.setup });
  const onmessage = () => {};
  const session = await utility.connectConversation({ callbacks: { onmessage } });
  assert.deepEqual(fake.calls[0], {
    type: "connect",
    config: { responseModalities: ["AUDIO"], inputAudioTranscription: {}, outputAudioTranscription: {} },
  });
  assert.equal(fake.callbacksSeen[0].onmessage, onmessage);
  assert.equal(session.mode, "conversation");
  assert.equal(session.modelKey, "gemini-2-5-flash-native-audio-dialog");
});

test("Gemini Live transcription opens a text response session", async () => {
  const fake = createSetup();
  const utility = createGeminiLiveAudioUtility({ nativeAudioDialogSetup: fake.setup, liveTranscriptionSetup: fake.setup });
  const session = await utility.connectTranscription();
  assert.deepEqual(fake.calls[0].config, { responseModalities: ["TEXT"], inputAudioTranscription: {} });
  assert.equal(session.mode, "transcription");
  assert.equal(session.modelKey, "gemini-3-5-transcribe-live");
});

test("Gemini Live session sends validated audio, text, video frames and stream-end events", async () => {
  const fake = createSetup();
  const utility = createGeminiLiveAudioUtility({ nativeAudioDialogSetup: fake.setup, liveTranscriptionSetup: fake.setup });
  const session = await utility.connectConversation();
  const audio = Buffer.from("pcm").toString("base64");
  const frame = Buffer.from("frame").toString("base64");
  await session.sendAudio({ data: audio, mimeType: "audio/pcm;rate=16000" });
  await session.sendText("नमस्कार");
  await session.sendVideoFrame({ data: frame, mimeType: "video/webm" });
  await session.endAudio();
  await session.sendClientContent({ turns: [{ role: "user", parts: [{ text: "hello" }] }] });
  assert.deepEqual(fake.calls.slice(1).map((item) => item.input ?? item), [
    { audio: { data: audio, mimeType: "audio/pcm;rate=16000" } },
    { text: "नमस्कार" },
    { video: { data: frame, mimeType: "video/webm" } },
    { audioStreamEnd: true },
    { type: "content", input: { turns: [{ role: "user", parts: [{ text: "hello" }] }] } },
  ]);
});

test("Gemini Live session rejects malformed or oversized chunks and use after close", async () => {
  const fake = createSetup();
  const utility = createGeminiLiveAudioUtility({ nativeAudioDialogSetup: fake.setup, liveTranscriptionSetup: fake.setup });
  const session = await utility.connectTranscription();
  await assert.rejects(() => session.sendAudio({ data: "bad!", mimeType: "audio/wav" }), { code: "GEMINI_LIVE_INVALID_MEDIA" });
  await assert.rejects(() => session.sendAudio({ data: Buffer.alloc(1024 * 1024 + 1).toString("base64"), mimeType: "audio/wav" }), { code: "GEMINI_LIVE_CHUNK_TOO_LARGE" });
  await assert.rejects(() => session.sendVideoFrame({ data: Buffer.from("x").toString("base64"), mimeType: "image/png" }), { code: "GEMINI_LIVE_UNSUPPORTED_MEDIA" });
  await session.close();
  assert.equal(fake.isClosed(), true);
  await assert.rejects(() => session.sendText("late"), { code: "GEMINI_LIVE_SESSION_CLOSED" });
  await session.close();
});

test("Gemini Live utility reports provider capabilities without changing another Main AI", () => {
  const conversation = createSetup();
  const transcription = createSetup();
  const utility = createGeminiLiveAudioUtility({ nativeAudioDialogSetup: conversation.setup, liveTranscriptionSetup: transcription.setup });
  const status = utility.getStatus();
  assert.equal(status.providerId, "google-gemini");
  assert.equal(status.capabilities.realtimeVoiceConversation.configured, true);
  assert.equal(status.capabilities.realtimeTranscription.available, true);
});
