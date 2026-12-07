import { GEMINI_38_FLASH_MODEL_ID } from "./setup.js";

export function normalizeGemini38FlashError(error) {
  const status = Number(error?.status ?? error?.statusCode ?? error?.code) || null;
  let code = "GEMINI_REQUEST_FAILED";
  let statusLabel = "ERROR";

  if (status === 400) {
    code = "GEMINI_INVALID_REQUEST";
    statusLabel = "INVALID_REQUEST";
  } else if (status === 401 || status === 403) {
    code = "GEMINI_ACCESS_DENIED";
    statusLabel = "ACCESS_DENIED";
  } else if (status === 404) {
    code = "GEMINI_MODEL_NOT_FOUND_OR_UNAVAILABLE";
    statusLabel = "MODEL_UNAVAILABLE";
  } else if (status === 429) {
    code = "GEMINI_RATE_LIMITED";
    statusLabel = "RATE_LIMITED";
  } else if (status === 500 || status === 502 || status === 503 || status === 504) {
    code = "GEMINI_PROVIDER_UNAVAILABLE";
    statusLabel = "NOT_REACHABLE";
  }

  return Object.freeze({
    code,
    status: statusLabel,
    httpStatus: status,
    message: String(error?.message ?? "Gemini request failed."),
  });
}

export async function generateGemini38FlashContent({
  client,
  contents,
  model = GEMINI_38_FLASH_MODEL_ID,
  config,
} = {}) {
  if (!client?.models || typeof client.models.generateContent !== "function") {
    throw new TypeError("A valid GoogleGenAI client is required.");
  }
  if (contents === undefined || contents === null || contents === "") {
    throw new TypeError("Gemini contents must not be empty.");
  }

  try {
    const response = await client.models.generateContent({
      model,
      contents,
      ...(config ? { config } : {}),
    });

    return Object.freeze({
      model,
      text: response?.text ?? "",
      response,
    });
  } catch (error) {
    const normalized = normalizeGemini38FlashError(error);
    const wrapped = new Error(normalized.message, { cause: error });
    wrapped.code = normalized.code;
    wrapped.status = normalized.status;
    wrapped.httpStatus = normalized.httpStatus;
    throw wrapped;
  }
}

export async function testGemini38FlashConnection({ client } = {}) {
  const result = await generateGemini38FlashContent({
    client,
    contents: "Reply with exactly: GEMINI_38_FLASH_OK",
    config: { maxOutputTokens: 32 },
  });

  return Object.freeze({
    model: GEMINI_38_FLASH_MODEL_ID,
    status: result.text.trim().includes("GEMINI_38_FLASH_OK") ? "CONNECTED" : "RESPONDED",
    responseReceived: Boolean(result.text),
  });
}
