const REQUIRED_OPERATIONS = Object.freeze(["put", "get", "list", "delete", "health"]);

function validateProvider(provider) {
  if (!provider || typeof provider !== "object") throw new TypeError("A storage provider adapter is required.");
  const id = String(provider.id || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(id)) throw new TypeError("Storage provider id must be a stable lowercase identifier.");
  for (const operation of REQUIRED_OPERATIONS) {
    if (typeof provider[operation] !== "function") {
      throw new TypeError(`Storage provider "${id}" must implement ${operation}().`);
    }
  }
  return Object.freeze({ ...provider, id });
}

/**
 * Central provider registry used by Chat AI and other application modules.
 * Provider adapters own credentials and transport details; callers only use
 * provider-neutral file references and never receive physical filesystem paths.
 */
export function createStorageProviderManager({ defaultProviderId = null, fallbackProviderIds = [], categoryProviderMap = {}, logger = null } = {}) {
  const providers = new Map();
  let selectedProviderId = defaultProviderId ? String(defaultProviderId).toLowerCase() : null;
  let activeFallbackProviderIds = [...fallbackProviderIds].map((id) => String(id).toLowerCase());
  let activeCategoryProviderMap = { ...categoryProviderMap };

  function register(provider) {
    const adapter = validateProvider(provider);
    if (providers.has(adapter.id)) throw new Error(`Storage provider "${adapter.id}" is already registered.`);
    providers.set(adapter.id, adapter);
    if (!selectedProviderId) selectedProviderId = adapter.id;
    return adapter.id;
  }

  function get(providerId = selectedProviderId) {
    const id = String(providerId || "").toLowerCase();
    const provider = providers.get(id);
    if (!provider) {
      const error = new Error(id ? `Storage provider "${id}" is not configured.` : "No default storage provider is configured.");
      error.code = "STORAGE_PROVIDER_UNAVAILABLE";
      error.statusCode = 503;
      throw error;
    }
    return provider;
  }

  async function resolveProviderId({ category = null } = {}) {
    const preferred = [
      category && activeCategoryProviderMap?.[category],
      selectedProviderId,
      ...activeFallbackProviderIds,
    ].filter((id, index, values) => id && values.indexOf(id) === index);
    for (const id of preferred) {
      const provider = providers.get(String(id).toLowerCase());
      if (!provider) continue;
      try {
        const status = await provider.health();
        if (status?.available !== false) return provider.id;
      } catch (error) {
        logger?.warn?.("storage.provider.routing_unavailable", { providerId: provider.id, code: error?.code || "STORAGE_PROVIDER_HEALTH_FAILED" });
      }
    }
    const error = new Error("No configured Storage provider is currently available for this file category.");
    error.code = "STORAGE_PROVIDER_UNAVAILABLE";
    error.statusCode = 503;
    throw error;
  }

  function updateRoutingConfiguration({ defaultProviderId: nextDefault, fallbackProviderIds: nextFallbacks = [], categoryProviderMap: nextCategoryMap = {} } = {}) {
    const normalizedDefault = String(nextDefault || "").trim().toLowerCase();
    if (!providers.has(normalizedDefault)) throw Object.assign(new Error("Default storage provider is not configured."), { code: "STORAGE_PROVIDER_UNAVAILABLE", statusCode: 400 });
    if (!Array.isArray(nextFallbacks) || nextFallbacks.some((id) => typeof id !== "string" || !providers.has(id.toLowerCase()))) throw Object.assign(new Error("Fallback providers must reference configured providers."), { code: "STORAGE_ROUTING_INVALID", statusCode: 400 });
    if (!nextCategoryMap || typeof nextCategoryMap !== "object" || Array.isArray(nextCategoryMap) || Object.entries(nextCategoryMap).some(([category, id]) => !/^[a-z][a-z0-9-]{0,31}$/.test(category) || typeof id !== "string" || !providers.has(id.toLowerCase()))) throw Object.assign(new Error("Category routing must reference configured providers."), { code: "STORAGE_ROUTING_INVALID", statusCode: 400 });
    selectedProviderId = normalizedDefault;
    activeFallbackProviderIds = [...new Set(nextFallbacks.map((id) => id.toLowerCase()).filter((id) => id !== normalizedDefault))];
    activeCategoryProviderMap = Object.fromEntries(Object.entries(nextCategoryMap).map(([category, id]) => [category, id.toLowerCase()]));
    return getRoutingConfiguration();
  }

  function getRoutingConfiguration() {
    return { defaultProviderId: selectedProviderId, fallbackProviderIds: [...activeFallbackProviderIds], categoryProviderMap: { ...activeCategoryProviderMap } };
  }

  function select(providerId) {
    const provider = get(providerId);
    selectedProviderId = provider.id;
    return selectedProviderId;
  }

  async function health(providerId) {
    const targets = providerId ? [get(providerId)] : [...providers.values()];
    return Promise.all(targets.map(async (provider) => {
      try {
        const result = await provider.health();
        return { id: provider.id, type: provider.type || "custom", configured: true, available: result?.available !== false, details: result?.details || null };
      } catch (error) {
        logger?.warn?.("storage.provider.health_failed", { providerId: provider.id, code: error?.code || "STORAGE_PROVIDER_HEALTH_FAILED" });
        return { id: provider.id, type: provider.type || "custom", configured: true, available: false, errorCode: error?.code || "STORAGE_PROVIDER_HEALTH_FAILED" };
      }
    }));
  }

  return Object.freeze({
    register,
    get,
    select,
    updateRoutingConfiguration,
    getRoutingConfiguration,
    getDefaultProviderId: () => selectedProviderId,
    resolveProviderId,
    list: () => [...providers.values()].map(({ id, type, capabilities = [] }) => ({ id, type: type || "custom", capabilities: [...capabilities] })),
    health,
    put: (input, providerId) => get(providerId).put(input),
    getFile: async (input, providerId) => {
      try {
        return await get(providerId).get(input);
      } catch (error) {
        if (error?.code === "ENOENT" || error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404 || error?.statusCode === 404) {
          error.code = "STORAGE_FILE_NOT_FOUND";
          error.statusCode = 404;
        }
        throw error;
      }
    },
    listFiles: (input, providerId) => get(providerId).list(input),
    deleteFile: (input, providerId) => get(providerId).delete(input),
  });
}
