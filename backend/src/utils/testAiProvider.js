
import { decryptApiKey } from "./aiProviderEncryption.js";
import { validateProviderUrl } from "./providerUrlSecurity.js";

export async function testAiProvider(provider) {
  if (!provider?.base_url || !provider?.provider_type) {
    return {
      success: false,
      message: "AI provider configuration is incomplete.",
    };
  }

  let baseUrl;

  try {
    baseUrl = await validateProviderUrl(
      provider.base_url,
      provider.provider_type,
    );
  } catch (error) {
    return {
      success: false,
      message: error.message || "AI provider URL validation failed.",
    };
  }

  const headers = {
    Accept: "application/json",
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

    try {
      const apiKey = decryptApiKey({
        encryptedApiKey: provider.encrypted_api_key,
        iv: provider.encryption_iv,
        authTag: provider.encryption_auth_tag,
      });

      headers.Authorization = `Bearer ${apiKey}`;
    } catch {
      console.error("AI provider key decryption failed:", {
        providerId: provider.id,
      });

      return {
        success: false,
        message: "Unable to use the configured AI provider.",
      };
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers,
      signal: controller.signal,
      redirect: "error",
    });

    // Provider response body is not needed for this connectivity test.
    await response.body?.cancel();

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

    console.error("AI provider connection test failed:", {
      providerId: provider.id,
      errorName: error.name,
      errorCode: error.cause?.code || null,
    });

    return {
      success: false,
      message: "Unable to connect to the provider. Check the URL and server configuration.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
