const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

function registryError(message, code = "AI_PROVIDER_REGISTRY_INVALID") {
  return Object.assign(new Error(message), { code });
}

function sanitizeProviderErrorMessage(value) {
  return String(value ?? "Provider connection test failed.")
    .replace(/(authorization\\s*[:=]\\s*)Bearer\\s+[^\\s,;]+/gi, "$1[REDACTED]")
    .replace(/(api[_ -]?key|authorization|bearer|access[_ -]?token|refresh[_ -]?token)(\s*[:=]\s*)([^\s,;]+)/gi, "$1$2[REDACTED]")
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .slice(0, 300);
}

function normalizeProvider(provider) {
  if (!provider || typeof provider !== "object") {
    throw new TypeError("Each AI provider registration must be an object.");
  }
  const id = String(provider.id ?? "").trim().toLowerCase();
  const name = String(provider.name ?? "").trim();
  if (!ID_PATTERN.test(id) || !name) {
    throw new TypeError("Each AI provider requires a valid id and non-empty name.");
  }
  if (!provider.modelRegistry || typeof provider.modelRegistry.list !== "function") {
    throw new TypeError(`Provider '${id}' must expose modelRegistry.list().`);
  }
  if (provider.getCredentials !== undefined && typeof provider.getCredentials !== "function") {
    throw new TypeError(`Provider '${id}' getCredentials must be a function.`);
  }

  return Object.freeze({
    id,
    name,
    category: String(provider.category ?? "cloud").trim().toLowerCase(),
    websiteUrl: provider.websiteUrl ? String(provider.websiteUrl) : null,
    documentationUrl: provider.documentationUrl ? String(provider.documentationUrl) : null,
    modelRegistry: provider.modelRegistry,
    getCredentials: provider.getCredentials ?? (() => ({ configured: false, credentialSource: null })),
  });
}

function normalizeModel(providerId, providerConfigured, model) {
  const key = String(model?.key ?? "").trim();
  const name = String(model?.name ?? key).trim();
  const capability = String(model?.capability ?? "").trim().toLowerCase();
  if (!key || !name || !capability) {
    throw registryError(`Provider '${providerId}' returned a model without key, name, or capability.`);
  }
  const modality = Array.isArray(model.modality)
    ? [...new Set(model.modality.map((value) => String(value).trim().toLowerCase()).filter(Boolean))]
    : [];

  return Object.freeze({
    providerId,
    key,
    name,
    modelId: model.modelId ?? model.apiModelId ?? null,
    capability,
    modality: Object.freeze(modality),
    tier: model.tier ?? null,
    status: model.status ?? "CATALOGUED",
    configured: providerConfigured,
    // A configured credential is not proof that a model connection was tested.
    connectionVerified: null,
    note: model.note ?? null,
  });
}

/**
 * Aggregates independently implemented provider setup registries.
 * It only exposes safe metadata; credentials and SDK clients never leave adapters.
 */
export function createAIProviderRegistry({ providers = [] } = {}) {
  if (!Array.isArray(providers)) throw new TypeError("providers must be an array.");

  const normalized = providers.map(normalizeProvider);
  const providerMap = new Map(normalized.map((provider) => [provider.id, provider]));
  if (providerMap.size !== normalized.length) {
    throw registryError("Duplicate AI provider IDs are not allowed.", "AI_PROVIDER_DUPLICATE");
  }

  function readProvider(provider) {
    const credentials = provider.getCredentials() ?? {};
    return Object.freeze({
      id: provider.id,
      name: provider.name,
      category: provider.category,
      websiteUrl: provider.websiteUrl,
      documentationUrl: provider.documentationUrl,
      configured: credentials.configured === true,
      credentialSource: credentials.credentialSource ?? null,
      status: credentials.configured === true ? "CONFIGURED" : "NOT_CONFIGURED",
    });
  }

  function readModels(provider) {
    const providerStatus = readProvider(provider);
    const models = provider.modelRegistry.list();
    if (!Array.isArray(models)) {
      throw registryError(`Provider '${provider.id}' modelRegistry.list() must return an array.`);
    }
    return models.map((model) => normalizeModel(provider.id, providerStatus.configured, model));
  }

  return Object.freeze({
    listProviders() {
      return normalized.map(readProvider);
    },

    listModels({ providerId, capability, modality, configuredOnly = false } = {}) {
      const providersToRead = providerId
        ? [providerMap.get(String(providerId).trim().toLowerCase())].filter(Boolean)
        : normalized;
      const requiredCapability = capability ? String(capability).trim().toLowerCase() : null;
      const requiredModality = modality ? String(modality).trim().toLowerCase() : null;

      return providersToRead.flatMap(readModels).filter((model) => {
        if (requiredCapability && model.capability !== requiredCapability) return false;
        if (requiredModality && !model.modality.includes(requiredModality)) return false;
        if (configuredOnly && !model.configured) return false;
        return true;
      });
    },

    async testModel(providerId, modelKey) {
      const id = String(providerId ?? "").trim().toLowerCase();
      const key = String(modelKey ?? "").trim();
      const provider = providerMap.get(id);
      if (!provider || !key) return null;
      let setup;
      try {
        setup = provider.modelRegistry.get(key);
      } catch (error) {
        return Object.freeze({
          success: false,
          providerId: id,
          modelKey: key,
          code: String(error?.code || "PROVIDER_SETUP_FAILED").slice(0, 100),
          statusCode: Number(error?.status ?? error?.statusCode) || null,
          latencyMs: 0,
          testedAt: new Date().toISOString(),
          message: sanitizeProviderErrorMessage(error?.message ?? "Provider setup could not be initialized."),
        });
      }
      if (!setup) return null;
      if (typeof setup.testConnection !== "function") {
        return Object.freeze({
          success: false,
          providerId: id,
          modelKey: key,
          code: "AI_PROVIDER_TEST_UNSUPPORTED",
          message: "This provider model does not expose a connection test.",
        });
      }

      const startedAt = Date.now();
      try {
        const result = await setup.testConnection();
        return Object.freeze({
          success: true,
          providerId: id,
          modelKey: key,
          modelId: setup.modelId ?? setup.apiModelId ?? result?.model ?? null,
          latencyMs: Math.max(0, Date.now() - startedAt),
          testedAt: new Date().toISOString(),
          details: result && typeof result === "object"
            ? Object.fromEntries(Object.entries(result).filter(([name, value]) =>
                !/key|secret|token|credential|authorization|headers|client/i.test(name)
                && (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null)))
            : null,
        });
      } catch (error) {
        const statusCode = Number(error?.status ?? error?.statusCode) || null;
        const code = statusCode === 429 ? "RATE_LIMITED"
          : statusCode === 401 || statusCode === 403 ? "ACCESS_DENIED"
            : statusCode && statusCode >= 500 ? "PROVIDER_UNAVAILABLE"
              : error?.code || (error?.name === "TimeoutError" ? "TIMEOUT" : "CONNECTION_TEST_FAILED");
        return Object.freeze({
          success: false,
          providerId: id,
          modelKey: key,
          code: String(code).slice(0, 100),
          statusCode,
          latencyMs: Math.max(0, Date.now() - startedAt),
          testedAt: new Date().toISOString(),
          message: sanitizeProviderErrorMessage(error?.message ?? "Provider connection test failed."),
        });
      }
    },

    getModel(providerId, modelKey) {
      const id = String(providerId ?? "").trim().toLowerCase();
      const key = String(modelKey ?? "").trim();
      const provider = providerMap.get(id);
      if (!provider || !key) return null;
      return readModels(provider).find((model) => model.key === key) ?? null;
    },

    findProvidersForCapability(capability, { modality, configuredOnly = true } = {}) {
      const models = this.listModels({ capability, modality, configuredOnly });
      const eligibleIds = new Set(models.map((model) => model.providerId));
      return this.listProviders().filter((provider) => eligibleIds.has(provider.id));
    },
  });
}
