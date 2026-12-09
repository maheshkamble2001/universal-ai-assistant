import { GROQ_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createGroqClient, resolveGroqApiKey } from "./client/createGroqClient.js";
import { createGroqModelSetup } from "./core/groqModelSetupFactory.js";
import {
  createProviderModelRegistry,
  extractProviderText,
  normalizeProviderError,
} from "../shared/providerUtilities.js";

export function resolveGroqCredentials({ env = process.env } = {}) {
  const apiKey = resolveGroqApiKey(env);
  return Object.freeze({
    configured: Boolean(apiKey),
    credentialSource: apiKey ? "GROQ_API_KEY" : null,
  });
}

export function normalizeGroqProviderError(error) {
  return normalizeProviderError(error, { providerId: "groq", fallbackCode: "REQUEST_FAILED" });
}

export function extractGroqText(response) {
  return extractProviderText(response);
}

export function createGroqModelRegistry({ env = process.env, client, GroqClient, credentialResolver = null } = {}) {
  let sharedClient = client ?? null;
  const getClient = async () => {
    if (!sharedClient) {
      const credentials = credentialResolver ? await credentialResolver.resolve("groq", ["GROQ_API_KEY"]) : { value: resolveGroqApiKey(env) };\n      const apiKey = credentials.value;
      if (!apiKey) {
        const error = new Error("GROQ_API_KEY is not configured.");
        error.code = "GROQ_API_KEY_MISSING";
        throw error;
      }
      sharedClient = createGroqClient({ apiKey, ...(GroqClient ? { GroqClient } : {}) });
    }
    return sharedClient;
  };

  return createProviderModelRegistry({
    providerId: "groq",
    catalog: GROQ_MODEL_CATALOG,
    createSetup: (modelKey) => credentialResolver
      ? createGroqModelSetup(modelKey, { client, getClient })
      : createGroqModelSetup(modelKey, { client: getClient() }),
  });
}
