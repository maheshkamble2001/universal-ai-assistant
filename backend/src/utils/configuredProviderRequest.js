
import { decryptApiKey } from "./aiProviderEncryption.js";
import { validateProviderUrl } from "./providerUrlSecurity.js";

const REQUEST_TIMEOUT_MS = 30000;
const MAX_OUTPUT_TOKENS = 2048;
const MAX_PROVIDER_RESPONSE_BYTES = 1024 * 1024;

async function readJsonResponseLimited(
  response,
  maxBytes = MAX_PROVIDER_RESPONSE_BYTES,
) {
  if (!response.body) {
    throw new Error("AI provider returned an empty response body.");
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error("AI provider response exceeded the size limit.");
      }

      chunks.push(value);
    }
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancellation errors.
    }

    throw error;
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;

  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder("utf-8", { fatal: true }).decode(combined);
  return JSON.parse(text);
}

export async function sendConfiguredProviderMessage(
  provider,
  message,
  modelOverride,
  systemInstructions = "",
) {
  const selectedModel = modelOverride || provider.default_model;

  if (!provider.base_url || !selectedModel) {
    return {
      success: false,
      status: 400,
      message: "The selected AI provider is not fully configured.",
    };
  }

  let baseUrl;

  try {
    baseUrl = await validateProviderUrl(
      provider.base_url,
      provider.provider_type,
    );
  } catch {
    console.error("AI provider URL validation failed:", {
      providerId: provider.id,
    });

    return {
      success: false,
      status: 400,
      message: "The configured AI provider URL is invalid or restricted.",
    };
  }

  const headers = {
    "Content-Type": "application/json",
  };

  if (provider.provider_type === "external") {
    if (
      !provider.encrypted_api_key ||
      !provider.encryption_iv ||
      !provider.encryption_auth_tag
    ) {
      return {
        success: false,
        status: 400,
        message: "The selected provider has no API key configured.",
      };
    }

    let apiKey;

    try {
      apiKey = decryptApiKey({
        encryptedApiKey: provider.encrypted_api_key,
        iv: provider.encryption_iv,
        authTag: provider.encryption_auth_tag,
      });
    } catch {
      console.error("AI provider key decryption failed:", {
        providerId: provider.id,
      });

      return {
        success: false,
        status: 500,
        message: "Unable to use the configured AI provider.",
      };
    }

    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: selectedModel,
        messages: [
          ...(typeof systemInstructions === "string" &&
          systemInstructions.trim()
            ? [{ role: "system", content: systemInstructions.trim() }]
            : []),
          { role: "user", content: message },
        ],
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal: controller.signal,
      redirect: "error",
    });

    let result;

    try {
      result = await readJsonResponseLimited(response);
    } catch (error) {
      if (error.message === "AI provider response exceeded the size limit.") {
        console.error("AI provider response exceeded size limit:", {
          providerId: provider.id,
        });

        return {
          success: false,
          status: 502,
          message: "AI provider returned a response that was too large.",
        };
      }

      console.error("AI provider returned an invalid response:", {
        providerId: provider.id,
      });

      return {
        success: false,
        status: 502,
        message: "AI provider returned an invalid response.",
      };
    }

    if (!response.ok) {
      console.error("Configured AI provider request failed:", {
        providerId: provider.id,
        status: response.status,
        errorCode: result?.error?.code || null,
        errorType: result?.error?.type || null,
      });

      return {
        success: false,
        status: 502,
        message: "AI provider request failed. Check provider settings.",
      };
    }

    const reply = result?.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return {
        success: false,
        status: 502,
        message: "The AI provider returned an unexpected response.",
      };
    }

    return {
      success: true,
      status: 200,
      data: {
        provider: provider.name,
        model: selectedModel,
        reply: reply.trim(),
      },
    };
  } catch (error) {
    if (error.name === "AbortError") {
      return {
        success: false,
        status: 504,
        message: "AI provider request timed out.",
      };
    }

    console.error("Configured AI provider connection error:", {
      providerId: provider.id,
      name: error.name,
      code: error.cause?.code || null,
    });

    return {
      success: false,
      status: 502,
      message: "Unable to connect to the configured AI provider.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
