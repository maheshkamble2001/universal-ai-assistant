import { getStorageProvider } from "./storageProviderRegistry.js";

const normalizeObjectKey = (key) => {
  if (typeof key !== "string" || key.length === 0 || key.length > 1024) {
    throw new TypeError("Storage object key must be a non-empty string up to 1024 characters.");
  }

  const normalized = key.replace(/\\/g, "/");
  if (
    normalized.startsWith("/") ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.split("/").some((part) => part === "." || part === "..") ||
    normalized.includes("\0")
  ) {
    throw new TypeError("Storage object key must be a safe relative path.");
  }

  return normalized;
};

const validateBody = (body) => {
  if (
    typeof body !== "string" &&
    !Buffer.isBuffer(body) &&
    !(body instanceof Uint8Array)
  ) {
    throw new TypeError("Storage object body must be a string, Buffer, or Uint8Array.");
  }
};

export async function putObject({ providerId, key, body, contentType, metadata = {} }) {
  const provider = getStorageProvider(providerId);
  const safeKey = normalizeObjectKey(key);
  validateBody(body);

  if (typeof contentType !== "string" || contentType.trim() === "") {
    throw new TypeError("Storage contentType is required.");
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("Storage metadata must be an object.");
  }

  return provider.putObject({
    key: safeKey,
    body,
    contentType: contentType.trim(),
    metadata: { ...metadata },
  });
}

export async function getObject({ providerId, key }) {
  return getStorageProvider(providerId).getObject({ key: normalizeObjectKey(key) });
}

export async function deleteObject({ providerId, key }) {
  return getStorageProvider(providerId).deleteObject({ key: normalizeObjectKey(key) });
}

export async function getObjectMetadata({ providerId, key }) {
  return getStorageProvider(providerId).getObjectMetadata({ key: normalizeObjectKey(key) });
}

export async function getStorageUsage({ providerId }) {
  return getStorageProvider(providerId).getUsage();
}
