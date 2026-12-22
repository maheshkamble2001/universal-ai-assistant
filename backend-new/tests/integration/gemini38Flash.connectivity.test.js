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
const requestTimeoutMs = 60_000;

test("Gemini 3.8 Flash live Interactions API connectivity", { skip: process.env.RUN_GEMINI_LIVE_TESTS !== "true", timeout: 70_000 }, async () => {
  assert.ok(
    apiKey,
    "Gemini API key missing. Configure the shared GEMINI_API_KEY in backend-new/.env.",
  );

  const startedAt = performance.now();
  let response;

  try {
    response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model,
        input: "Explain how TCP congestion control works in two sentences.",
      }),
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
  } catch (error) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    assert.fail(
      `Gemini Interactions API request ${timedOut ? "timed out" : "failed"} after ${latencyMs}ms: ${String(error?.message ?? error)}`,
    );
  }

  const latencyMs = Math.round(performance.now() - startedAt);
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const apiMessage = payload?.error?.message ?? response.statusText ?? "Unknown API error";
    assert.fail(
      `Gemini Interactions API returned HTTP ${response.status} after ${latencyMs}ms: ${String(apiMessage).slice(0, 500)}`,
    );
  }

  const outputText = (payload?.steps ?? [])
    .filter((step) => step?.type === "model_output")
    .flatMap((step) => step?.content ?? [])
    .filter((item) => item?.type === "text")
    .map((item) => item?.text ?? "")
    .join("")
    .trim();

  assert.equal(
    payload?.status,
    "completed",
    `Gemini interaction did not complete. status=${payload?.status ?? "unknown"}; interactionId=${payload?.id ?? "unavailable"}`,
  );
  assert.ok(outputText, "Gemini returned a completed interaction without text output.");

  console.log("\\n[GEMINI_CONNECTIVITY]", JSON.stringify({
    provider: "google-gemini",
    api: "Interactions API",
    model,
    status: "CONNECTED",
    httpStatus: response.status,
    latencyMs,
    response: outputText.slice(0, 240),
    apiKey: "configured (hidden)",
  }, null, 2));
});
