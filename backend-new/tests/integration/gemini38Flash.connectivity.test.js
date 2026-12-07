import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { GoogleGenAI } from "@google/genai";

const apiKey = [
  process.env.GEMINI_API_KEY,
  process.env.GOOGLE_API_KEY,
  process.env.GOOGLE_GENAI_API_KEY,
].map((value) => String(value ?? "").trim()).find(Boolean);

const model = String(
  process.env.GEMINI_38_FLASH_MODEL ?? "gemini-3.8-flash",
).trim();

test(
  "Gemini 3.8 Flash live API connectivity",
  { timeout: 90_000 },
  async () => {
    assert.ok(
      apiKey,
      "Gemini API key missing. Set GEMINI_API_KEY in backend-new/.env before running this live test.",
    );

    const ai = new GoogleGenAI({ apiKey });

    const startedAt = Date.now();
    let interaction;

    try {
      interaction = await ai.interactions.create({
        model,
        input: "Reply with exactly this text: GEMINI_38_FLASH_LIVE_OK",
      });
    } catch (error) {
      const status = Number(error?.status ?? error?.statusCode) || "unknown";
      const message = String(error?.message ?? "Unknown Gemini API error");
      assert.fail(
        `Gemini API connectivity failed. model=${model}, httpStatus=${status}, error=${message}`,
      );
    }

    const outputText = String(interaction?.output_text ?? "").trim();
    const latencyMs = Date.now() - startedAt;

    assert.ok(
      outputText.length > 0,
      "Gemini API request succeeded but returned no output_text.",
    );

    console.log("\nGemini live connectivity result:");
    console.log(`Model: ${model}`);
    console.log(`Status: ${interaction?.status ?? "response-received"}`);
    console.log(`Latency: ${latencyMs} ms`);
    console.log(`Response: ${outputText.slice(0, 180)}`);
    console.log("API key: configured (value hidden)");

    assert.equal(
      interaction?.status,
      "completed",
      `Gemini interaction did not complete. status=${interaction?.status ?? "unknown"}`,
    );
  },
);
