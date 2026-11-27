const REQUIRED_METHODS = [
  "putObject",
  "getObject",
  "deleteObject",
  "getObjectMetadata",
  "getUsage",
];

const providers = new Map();

export function validateStorageProvider(provider) {
  if (!provider || typeof provider !== "object") {
    throw new TypeError("Storage provider must be an object.");
  }

  if (typeof provider.id !== "string" || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(provider.id)) {
    throw new TypeError("Storage provider id must be 2-64 lowercase letters, numbers, or hyphens.");
  }

  for (const method of REQUIRED_METHODS) {
    if (typeof provider[method] !== "function") {
      throw new TypeError(`Storage provider "${provider.id}" must implement ${method}().`);
    }
  }

  return true;
}

export function registerStorageProvider(provider) {
  validateStorageProvider(provider);
  if (providers.has(provider.id)) {
    throw new Error(`Storage provider "${provider.id}" is already registered.`);
  }
  providers.set(provider.id, provider);
  return provider;
}

export function getStorageProvider(providerId) {
  if (typeof providerId !== "string" || !providers.has(providerId)) {
    throw new Error(`Storage provider "${String(providerId)}" is not registered.`);
  }
  return providers.get(providerId);
}

export function listStorageProviders() {
  return [...providers.values()].map(({ id, capabilities = {} }) => ({
    id,
    capabilities: { ...capabilities },
  }));
}

export function unregisterStorageProvider(providerId) {
  return providers.delete(providerId);
}

export function clearStorageProviders() {
  providers.clear();
}
