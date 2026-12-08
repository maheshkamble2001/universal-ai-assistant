import { GoogleGenAI } from "@google/genai";
import { GOOGLE_AI_MODEL_CATALOG } from "../../external-setups/ai-providers/google-gemini/catalog/model-catalog.js";

const apiKey = String(process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? process.env.GOOGLE_GENAI_API_KEY ?? "").trim();
const liveModels = GOOGLE_AI_MODEL_CATALOG.filter((model) =>
  ["live", "live-reasoning", "live-translation", "transcription", "native-audio-dialog"].includes(model.capability)
);
const musicModels = GOOGLE_AI_MODEL_CATALOG.filter((model) => model.capability === "music-generation");

function safeError(error) {
  const message = String(error?.message ?? "Unknown Live API error")
    .replaceAll(apiKey, "[REDACTED]")
    .replace(/AIza[\w-]{20,}/g, "[REDACTED]")
    .slice(0, 220);
  return { code: error?.code ?? error?.status ?? "UNKNOWN", message };
}

async function verifyLiveModel(client, model) {
  let session;
  try {
    if (model.capability === "music-generation") {
      if (typeof client.live?.music?.connect !== "function") throw new Error("Installed @google/genai SDK does not expose live.music.connect().");
      session = await client.live.music.connect({
        model: model.apiModelId,
        callbacks: { onmessage() {}, onerror() {}, onclose() {} },
      });
    } else {
      if (typeof client.live?.connect !== "function") throw new Error("Installed @google/genai SDK does not expose live.connect().");
      session = await client.live.connect({
        model: model.apiModelId,
        config: { responseModalities: ["AUDIO"] },
        callbacks: { onmessage() {}, onerror() {}, onclose() {} },
      });
    }
    if (!session) throw new Error("Provider returned an empty realtime session.");
    if (typeof session.close === "function") await session.close();
    else if (typeof session.stop === "function") await session.stop();
    else throw new Error("Provider session cannot be closed safely.");
    console.log(`${model.key.padEnd(42)} | LIVE_HANDSHAKE_PASSED | ${model.apiModelId}`);
    return true;
  } catch (error) {
    try {
      if (session?.close) await session.close();
      else if (session?.stop) await session.stop();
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
  if (failed > 0) process.exitCode = 1;
}
