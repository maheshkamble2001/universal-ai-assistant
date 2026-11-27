import { assertStorageAccess } from "./storageAccessPolicy.js";
import {
  putObject as defaultPutObject,
  getObject as defaultGetObject,
  deleteObject as defaultDeleteObject,
  getObjectMetadata as defaultGetObjectMetadata,
} from "./storageService.js";

const MAX_MODEL_READ_BYTES = 2 * 1024 * 1024;

function validateScope(scope) {
  if (scope !== "shared" && scope !== "model") {
    throw new TypeError("Storage scope must be shared or model.");
  }
}

function namespaceKey(scope, modelId, key) {
  if (typeof key !== "string" || !key.trim()) {
    throw new TypeError("Storage key is required.");
  }
  const normalized = key.trim().replace(/\\/g, "/");
  if (
    normalized.startsWith("/") ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.split("/").some((part) => part === "." || part === "..")
  ) {
    throw new TypeError("Storage key must be a safe relative path.");
  }
  return scope === "shared"
    ? `shared/${normalized}`
    : `models/${modelId}/${normalized}`;
}

/**
 * Creates the narrow storage tool surface exposed to a selected AI model.
 * Provider selection and permission grants are resolved by trusted backend
 * callbacks; a model cannot select a provider or another model's namespace.
 */
export function createModelStorageGateway({
  getGrants,
  resolveProviderId,
  putObject = defaultPutObject,
  getObject = defaultGetObject,
  deleteObject = defaultDeleteObject,
  getObjectMetadata = defaultGetObjectMetadata,
} = {}) {
  if (typeof getGrants !== "function" || typeof resolveProviderId !== "function") {
    throw new TypeError("Model storage gateway requires trusted grant and provider resolvers.");
  }

  async function resolveContext({ userId, modelId, scope, action }) {
    validateScope(scope);
    const grants = await getGrants({ userId, modelId });
    assertStorageAccess({ userId, modelId, scope, action, grants });
    const providerId = await resolveProviderId({ userId, modelId, scope });
    if (typeof providerId !== "string" || !providerId) {
      throw new Error("No storage provider is configured for this scope.");
    }
    return { providerId, keyPrefixModelId: Number(modelId) };
  }

  return Object.freeze({
    async read({ userId, modelId, scope, key }) {
      const context = await resolveContext({ userId, modelId, scope, action: "read" });
      const objectKey = namespaceKey(scope, context.keyPrefixModelId, key);
      const metadata = await getObjectMetadata({ providerId: context.providerId, key: objectKey });
      const size = Number(metadata?.size ?? metadata?.contentLength);
      if (!Number.isFinite(size) || size < 0 || size > MAX_MODEL_READ_BYTES) {
        throw new Error("Model storage read exceeds the configured 2 MiB limit or has unknown size.");
      }
      return getObject({ providerId: context.providerId, key: objectKey, metadata });
    },

    async write({ userId, modelId, scope, key, body, contentType, metadata = {} }) {
      const context = await resolveContext({ userId, modelId, scope, action: "write" });
      const objectKey = namespaceKey(scope, context.keyPrefixModelId, key);
      return putObject({
        providerId: context.providerId,
        key: objectKey,
        body,
        contentType,
        metadata: { ...metadata, ownerUserId: Number(userId), modelId: Number(modelId), scope },
      });
    },

    async remove({ userId, modelId, scope, key }) {
      const context = await resolveContext({ userId, modelId, scope, action: "delete" });
      const objectKey = namespaceKey(scope, context.keyPrefixModelId, key);
      return deleteObject({ providerId: context.providerId, key: objectKey });
    },
  });
}
