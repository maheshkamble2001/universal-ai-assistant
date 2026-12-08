import { GOOGLE_AI_MODEL_CATALOG } from "../../external-setups/ai-providers/google-gemini/catalog/model-catalog.js";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const apiKey = String(process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? process.env.GOOGLE_GENAI_API_KEY ?? "").trim();
const shouldProbe = process.argv.includes("--probe");

function safeError(error) {
  const status = Number(error?.status ?? error?.code ?? 0) || null;
  const message = String(error?.message ?? "Unknown provider error")
    .replaceAll(apiKey, "[REDACTED]")
    .replace(/AIza[\w-]{20,}/g, "[REDACTED]")
    .slice(0, 220);
  return { status, message };
}

async function listModels() {
  const models = [];
  let pageToken;
  do {
    const url = new URL(`${API_BASE}/models`);
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, {
      headers: { "x-goog-api-key": apiKey },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload?.error?.message ?? `Models API returned HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    models.push(...(payload.models ?? []));
    pageToken = payload.nextPageToken;
  } while (pageToken);
  return models;
}

async function probeGenerate(modelId, contents, config) {
  const response = await fetch(`${API_BASE}/models/${encodeURIComponent(modelId)}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: contents }] }],
      ...(config ? { generationConfig: config } : {}),
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.error?.message ?? `generateContent returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

async function withTransientRetry(operation, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const status = Number(error?.status ?? error?.code ?? 0);
      if (![429, 500, 502, 503, 504].includes(status) || attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

async function probeEmbedding(modelId) {
  const response = await fetch(`${API_BASE}/models/${encodeURIComponent(modelId)}:embedContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      content: { parts: [{ text: "Google AI model setup verification." }] },
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.error?.message ?? `embedContent returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

function print(row) {
  console.log([
    row.key.padEnd(42),
    row.apiModelId.padEnd(43),
    row.status.padEnd(23),
    row.methods.join(",") || "-",
    row.detail ?? "",
  ].join(" | "));
}

if (!apiKey) {
  console.error("GEMINI_API_KEY is missing. Set it in backend-new/.env; never paste it into chat.");
  process.exitCode = 2;
} else {
  console.log("Google AI Studio model verification");
  console.log(`Mode: ${shouldProbe ? "metadata + minimal API probes" : "metadata only (no generation calls)"}`);
  console.log("API key: [configured; value hidden]");
  try {
    const availableModels = await listModels();
    const byId = new Map(availableModels.map((model) => [String(model.name ?? "").replace(/^models\//, ""), model]));
    let found = 0;
    let passed = 0;
    let failed = 0;
    let metadataOnly = 0;

    for (const model of GOOGLE_AI_MODEL_CATALOG) {
      if (model.status === "RESTRICTED_FOR_NEW_PROJECTS") {
        failed += 1;
        print({ key: model.key, apiModelId: model.apiModelId, status: "RESTRICTED_FOR_NEW_PROJECTS", methods: [], detail: `Google returned 404 for this project; replacement: ${model.replacementModelKey ?? "check catalogue"}` });
        continue;
      }
      const remote = byId.get(model.apiModelId);
      if (!remote) {
        failed += 1;
        print({ key: model.key, apiModelId: model.apiModelId, status: "NOT_IN_MODEL_LIST", methods: [], detail: "Not exposed to this API key / API version" });
        continue;
      }
      found += 1;
      const methods = remote.supportedGenerationMethods ?? [];
      const expectedMethod = model.capability === "embeddings" ? "embedContent"
        : ["live", "live-reasoning", "live-translation", "transcription", "native-audio-dialog", "music-generation"].includes(model.capability)
          ? "Live API"
          : "generateContent";
      const supportsExpected = expectedMethod === "Live API"
        ? true
        : methods.includes(expectedMethod);

      if (!supportsExpected) {
        failed += 1;
        print({ key: model.key, apiModelId: model.apiModelId, status: "CAPABILITY_NOT_LISTED", methods, detail: `Expected ${expectedMethod}` });
        continue;
      }

      if (!shouldProbe || expectedMethod === "Live API") {
        metadataOnly += 1;
        print({ key: model.key, apiModelId: model.apiModelId, status: expectedMethod === "Live API" ? "LIVE_METADATA_ONLY" : "AVAILABLE_METADATA_ONLY", methods, detail: expectedMethod === "Live API" ? "Live handshake not attempted by this script" : "Model listed with expected method; call not executed" });
        continue;
      }

      try {
        if (model.capability === "embeddings") {
          const result = await withTransientRetry(() => probeEmbedding(model.apiModelId));
          if (!result?.embedding?.values?.length) throw new Error("No embedding vector returned.");
        } else if (model.capability === "text-to-speech") {
          const result = await withTransientRetry(() => probeGenerate(model.apiModelId, "Generate speech audio only. Read aloud exactly: Hello from Google AI.", {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
            maxOutputTokens: 64,
          }));
          const audioPart = (result?.candidates ?? [])
            .flatMap((candidate) => candidate?.content?.parts ?? [])
            .find((part) => part?.inlineData?.data && String(part.inlineData.mimeType ?? "").startsWith("audio/"));
          if (!audioPart) throw new Error("No audio payload returned by the TTS model.");
        } else {
          const result = await withTransientRetry(() => probeGenerate(model.apiModelId, "Reply with exactly OK.", { maxOutputTokens: 8 }));
          if (!result?.candidates?.length) throw new Error("No generation candidate returned.");
        }
        passed += 1;
        print({ key: model.key, apiModelId: model.apiModelId, status: "PROBE_PASSED", methods, detail: "Minimal API request succeeded" });
      } catch (error) {
        failed += 1;
        const safe = safeError(error);
        print({ key: model.key, apiModelId: model.apiModelId, status: "PROBE_FAILED", methods, detail: `HTTP ${safe.status ?? "?"}: ${safe.message}` });
      }
    }

    console.log("\nSummary");
    console.log(`Catalog entries: ${GOOGLE_AI_MODEL_CATALOG.length}`);
    console.log(`Visible in this API key: ${found}`);
    console.log(`Probe passed: ${passed}`);
    console.log(`Metadata-only / Live not probed: ${metadataOnly}`);
    console.log(`Missing, unsupported, or failed: ${failed}`);
    console.log("Note: Live and Lyria require their dedicated realtime/music adapters and are never marked probe-passed by this script.");
    if (failed > 0) process.exitCode = 1;
  } catch (error) {
    const safe = safeError(error);
    console.error(`MODEL_LIST_FAILED (HTTP ${safe.status ?? "?"}): ${safe.message}`);
    process.exitCode = 1;
  }
}
