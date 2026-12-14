const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;

export function createStorageFileReference(providerId, key) {
  const provider = String(providerId || "").toLowerCase();
  if (!PROVIDER_ID_PATTERN.test(provider) || typeof key !== "string" || !key.trim()) {
    throw new TypeError("A valid storage provider id and object key are required.");
  }
  return "sp1_" + Buffer.from(JSON.stringify({ providerId: provider, key }), "utf8").toString("base64url");
}

/** Validates the opaque reference and enforces the authenticated user's object-key prefix. */
export function parseStorageFileReference(fileId, userId) {
  if (typeof fileId !== "string" || !/^sp1_[A-Za-z0-9_-]{8,2000}$/.test(fileId)) return null;
  try {
    const value = JSON.parse(Buffer.from(fileId.slice(4), "base64url").toString("utf8"));
    if (!value || typeof value !== "object" ||
        typeof value.providerId !== "string" || !PROVIDER_ID_PATTERN.test(value.providerId) ||
        typeof value.key !== "string" || value.key.includes("\0")) return null;
    const key = value.key.replace(/\\/g, "/");
    const prefix = `users/${Number(userId)}/`;
    if (!Number.isSafeInteger(Number(userId)) || Number(userId) < 1 ||
        !key.startsWith(prefix) || key.startsWith("/") ||
        key.split("/").some((part) => !part || part === "." || part === "..")) return null;
    return { providerId: value.providerId, key };
  } catch { return null; }
}
