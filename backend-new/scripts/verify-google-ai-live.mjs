import { GoogleGenAI } from "@google/genai";
import { GOOGLE_AI_MODEL_CATALOG } from "../../external-setups/ai-providers/google-gemini/catalog/model-catalog.js";

const apiKey = String(process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? process.env.GOOGLE_GENAI_API_KEY ?? "").trim();
const liveModels = GOOGLE_AI_MODEL_CATALOG.filter((model) =>
  ["live", "live-reasoning", "live-translation", "transcription", "native-audio-dialog"].includes(model.capability)
);
const musicModels = GOOGLE_AI_MODEL_CATALOG.filter((model) => model.capability === "music-generation");
const timeoutMs = Math.max(1000, Number(process.env.GOOGLE_AI_LIVE_TIMEOUT_MS ?? 20000));

function safeError(error) {
  const message = String(error?.message ?? "Unknown Live API error")
    .replaceAll(apiKey, "[REDACTED]")
    .replace(/AIza[\w-]{20,}/g, "[REDACTED]")
    .slice(0, 220);
  return { code: error?.code ?? error?.status ?? "UNKNOWN", message };
}

async function closeSession(session) {
  if (typeof session?.close === "function") await session.close();
  else if (typeof session?.stop === "function") await session.stop();
}

async function connectWithTimeout(connectOperation, model) {
  let timedOut = false;
  let timer;
  const connection = connectOperation();
  // If the SDK resolves after our timeout, close the late session immediately.
  connection.then((lateSession) => {
    if (timedOut) void closeSession(lateSession).catch(() => {});
  }).catch(() => {});
  try {
    return await Promise.race([
      connection,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          const error = new Error(`Live connection exceeded ${timeoutMs}ms timeout.`);
          error.code = "LIVE_HANDSHAKE_TIMEOUT";
          reject(error);
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function getLiveHandshakeConfig(model) {
  // Transcribe Live is text-output ASR; audio output is not its response modality.
  if (model.capability === "transcription") {
    return { responseModalities: ["TEXT"] };
  }

  // Extended Thinking requires an explicit thinking level in its setup message.
  if (model.capability === "live-reasoning") {
    return {
      responseModalities: ["AUDIO"],
      thinkingConfig: { thinkingLevel: "LOW" },
    };
  }

  return { responseModalities: ["AUDIO"] };
}

async function verifyLiveModel(client, model) {
  let session;
  try {
    if (model.capability === "music-generation") {
      if (typeof client.live?.music?.connect !== "function") throw new Error("Installed @google/genai SDK does not expose live.music.connect().");
      session = await connectWithTimeout(() => client.live.music.connect({
        model: model.apiModelId,
        callbacks: { onmessage() {}, onerror() {}, onclose() {} },
      }), model);
    } else {
      if (typeof client.live?.connect !== "function") throw new Error("Installed @google/genai SDK does not expose live.connect().");
      session = await connectWithTimeout(() => client.live.connect({
        model: model.apiModelId,
        config: getLiveHandshakeConfig(model),
        callbacks: { onmessage() {}, onerror() {}, onclose() {} },
      }), model);
    }
    if (!session) throw new Error("Provider returned an empty realtime session.");
    if (typeof session?.close !== "function" && typeof session?.stop !== "function") throw new Error("Provider session cannot be closed safely.");
    await closeSession(session);
    console.log(`${model.key.padEnd(42)} | LIVE_HANDSHAKE_PASSED | ${model.apiModelId}`);
    return true;
  } catch (error) {
    try {
      await closeSession(session);
    } catch {}
    const safe = safeError(error);
    console.log(`${model.key.padEnd(42)} | LIVE_HANDSHAKE_FAILED | ${safe.code}: ${safe.message}`);
    return false;
  }
}

if (!apiKey) {
  console.error("GEMINI_API_KEY is missing. Set it in backend-new/.env; never paste it into chat.");
  process.exitCode = 2;
} else {
  console.log("Google AI Studio Live / Lyria handshake verification");
  console.log("API key: [configured; value hidden]");
  console.log(`Per-model connection timeout: ${timeoutMs}ms`);
  const client = new GoogleGenAI({ apiKey });
  let passed = 0;
  let failed = 0;
  for (const model of [...liveModels, ...musicModels]) {
    if (await verifyLiveModel(client, model)) passed += 1;
    else failed += 1;
  }
  console.log(`\nLive/music entries: ${liveModels.length + musicModels.length}`);
  console.log(`Handshake passed: ${passed}`);
  console.log(`Handshake failed: ${failed}`);
  console.log("A successful handshake verifies session establishment only; it does not verify sustained audio/video streaming, translation quality, transcription accuracy, or music output.");
  // This is a standalone diagnostic script. Exit explicitly so a timed-out SDK
  // websocket cannot keep the Node process alive after all model results print.
  process.exit(failed > 0 ? 1 : 0);
}
