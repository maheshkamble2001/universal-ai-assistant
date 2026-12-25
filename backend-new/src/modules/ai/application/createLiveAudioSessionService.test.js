import test from "node:test";
import assert from "node:assert/strict";
import { createLiveAudioSessionService } from "./createLiveAudioSessionService.js";

function createMainAI() {
  const connections = [];
  const makeSession = ({ callbacks }) => {
    const sent = [];
    const session = {
      modelKey: "gemini-live-test",
      sendAudio: async (value) => sent.push({ type: "audio", value }),
      sendText: async (value) => sent.push({ type: "text", value }),
      sendVideoFrame: async (value) => sent.push({ type: "video", value }),
      endAudio: async () => sent.push({ type: "audio_end" }),
      close: async () => sent.push({ type: "close" }),
      sent,
    };
    connections.push({ callbacks, session });
    return session;
  };
  return {
    connections,
    connectLiveAudioConversation: async (options) => makeSession(options),
    connectLiveAudioTranscription: async (options) => makeSession(options),
  };
}

test("creates user-owned conversation and transcription sessions", async () => {
  const mainAI = createMainAI();
  const service = createLiveAudioSessionService({ mainAIService: mainAI, idFactory: () => "session-1" });
  const result = await service.create({ userId: 42 });
  assert.deepEqual(result, { sessionId: "session-1", mode: "conversation", model: "gemini-live-test" });
  assert.equal(mainAI.connections.length, 1);
  const transcription = createLiveAudioSessionService({ mainAIService: mainAI, idFactory: () => "session-2" });
  assert.equal((await transcription.create({ userId: 42, mode: "transcription" })).mode, "transcription");
});

test("streams provider events to subscribers and replays events after a cursor", async () => {
  const mainAI = createMainAI();
  const service = createLiveAudioSessionService({ mainAIService: mainAI, idFactory: () => "session-1" });
  await service.create({ userId: 7 });
  mainAI.connections[0].callbacks.onmessage({ serverContent: { text: "hello" } });
  const received = [];
  const unsubscribe = service.subscribe({ userId: 7, sessionId: "session-1", listener: (event) => received.push(event) });
  assert.equal(received[0].type, "message");
  mainAI.connections[0].callbacks.onmessage({ serverContent: { text: "again" } });
  assert.equal(received.length, 2);
  unsubscribe();
});

test("enforces ownership, session count, supported inputs and explicit close", async () => {
  const mainAI = createMainAI();
  const service = createLiveAudioSessionService({ mainAIService: mainAI, idFactory: (() => { let n = 0; return () => `s-${++n}`; })() });
  await service.create({ userId: 7 });
  await assert.rejects(service.send({ userId: 8, sessionId: "s-1", type: "text", text: "no" }), { code: "LIVE_AUDIO_SESSION_NOT_FOUND" });
  await assert.rejects(service.send({ userId: 7, sessionId: "s-1", type: "unknown" }), { code: "LIVE_AUDIO_INPUT_INVALID" });
  await service.create({ userId: 7 });
  await assert.rejects(service.create({ userId: 7 }), { code: "LIVE_AUDIO_SESSION_LIMIT" });
  await service.close({ userId: 7, sessionId: "s-1" });
  assert.equal(service.size, 1);
});

test("expires old sessions and closes provider resources", async () => {
  let clock = 1000;
  const mainAI = createMainAI();
  const service = createLiveAudioSessionService({ mainAIService: mainAI, now: () => clock, idFactory: () => "expired" });
  await service.create({ userId: 7 });
  clock += 10 * 60 * 1000 + 1;
  await assert.rejects(service.send({ userId: 7, sessionId: "expired", type: "audio_end" }), { code: "LIVE_AUDIO_SESSION_EXPIRED" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(service.size, 0);
  assert.equal(mainAI.connections[0].session.sent.some((item) => item.type === "close"), true);
});
