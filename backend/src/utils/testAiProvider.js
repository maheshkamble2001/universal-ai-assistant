
import { decryptApiKey } from "./aiProviderEncryption.js";

export async function testAiProvider(provider) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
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
          message: "API key is not configured for this provider.",
        };
      }

      const apiKey = decryptApiKey({
        encryptedApiKey: provider.encrypted_api_key,
        iv: provider.encryption_iv,
        authTag: provider.encryption_auth_tag,
      });

      headers.Authorization = `Bearer ${apiKey}`;
    }

    const baseUrl = provider.base_url.replace(/\/+$/, "");

    const response = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        success: false,
        message: `Provider connection failed (HTTP ${response.status}). Check the URL and credentials.`,
      };
    }

    return {
      success: true,
      message: "Provider connection test successful.",
    };
  } catch (error) {
    if (error.name === "AbortError") {
      return {
        success: false,
        message: "Provider connection timed out.",
      };
    }

    return {
      success: false,
      message: "Unable to connect to the provider. Check the URL and server configuration.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
