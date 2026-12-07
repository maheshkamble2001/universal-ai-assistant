import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const apiKey = [
  process.env.GEMINI_API_KEY,
  process.env.GOOGLE_API_KEY,
  process.env.GOOGLE_GENAI_API_KEY,
].map((value) => String(value ?? "").trim()).find(Boolean);

const model = "gemini-3.8-flash";
const requestTimeoutMs = 30_000;

test("Gemini 3.8 Flash live API connectivity", { timeout: 40_000 }, async () => {
  assert.ok(
    apiKey,
    "Gemini API key missing. Set the shared GEMINI_API_KEY in backend-new/.env.",
  );

  const startedAt = performance.now();
  let response;

  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with exactly: GEMINI_CONNECTION_OK" }] }],
          generationConfig: { maxOutputTokens: 32 },
        }),
        signal: AbortSignal.timeout(requestTimeoutMs),
      },
    );
  } catch (error) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    assert.fail(
      `Gemini network request ${timedOut ? "timed out" : "failed"} after ${latencyMs}ms. ${String(error?.message ?? error)}`,
    );
  }

  const latencyMs = Math.round(performance.now() - startedAt);
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const apiMessage = payload?.error?.message ?? response.statusText ?? "Unknown API error";
    assert.fail(
      `Gemini API returned HTTP ${response.status} after ${latencyMs}ms: ${String(apiMessage).slice(0, 500)}`,
    );
  }

  const outputText = (payload?.candidates ?? [])
    .flatMap((candidate) => candidate?.content?.parts ?? [])
    .map((part) => part?.text ?? "")
    .join("")
    .trim();

  assert.ok(outputText, "Gemini API returned HTTP success but no text candidate.");

  console.log("\\n[GEMINI_CONNECTIVITY]", JSON.stringify({
    provider: "google-gemini",
    model,
    status: "CONNECTED",
    httpStatus: response.status,
    latencyMs,
    response: outputText.slice(0, 120),
    apiKey: "configured (hidden)",
  }, null, 2));
});
