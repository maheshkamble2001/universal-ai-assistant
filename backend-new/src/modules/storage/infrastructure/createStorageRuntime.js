import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { createStorageProviderManager } from "../application/createStorageProviderManager.js";
import { createFilesystemStorageAdapter } from "./createFilesystemStorageAdapter.js";
import { createNasStorageAdapter } from "./createNasStorageAdapter.js";
import { createSupabaseStorageAdapter } from "./createSupabaseStorageAdapter.js";
import { createS3CompatibleStorageAdapter } from "./createS3CompatibleStorageAdapter.js";

/**
 * Creates the server-side storage provider registry from private runtime config.
 * Missing providers remain unavailable; the manager never silently changes providers.
 */
export function createStorageRuntime({ config, logger = null, fetchImpl = fetch } = {}) {
  if (!config || typeof config !== "object") throw new TypeError("Storage runtime config is required.");
  const manager = createStorageProviderManager({
    defaultProviderId: config.storageDefaultProviderId || null,
    fallbackProviderIds: config.storageFallbackProviderIds || [],
    categoryProviderMap: config.storageCategoryProviderMap || {},
    logger,
  });

  if (config.serverStorageRoot) {
    manager.register(createFilesystemStorageAdapter({
      id: "server-filesystem",
      rootPath: config.serverStorageRoot,
    }));
  }
  if (config.nasStorageRoot) {
    manager.register(createNasStorageAdapter({ rootPath: config.nasStorageRoot }));
  }
  if (config.supabaseStorageUrl && config.supabaseStorageBucket && config.supabaseServiceRoleKey) {
    manager.register(createSupabaseStorageAdapter({
      url: config.supabaseStorageUrl,
      bucket: config.supabaseStorageBucket,
      serviceKey: config.supabaseServiceRoleKey,
      fetchImpl,
    }));
  }
  if (config.s3Bucket && config.s3AccessKeyId && config.s3SecretAccessKey) {
    try {
      const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } = require("@aws-sdk/client-s3");
      const client = new S3Client({
        region: config.s3Region || "auto",
        endpoint: config.s3Endpoint || undefined,
        forcePathStyle: config.s3ForcePathStyle,
        credentials: {
          accessKeyId: config.s3AccessKeyId,
          secretAccessKey: config.s3SecretAccessKey,
        },
      });
      manager.register(createS3CompatibleStorageAdapter({
        client,
        bucket: config.s3Bucket,
        commands: { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command },
      }));
    } catch (error) {
      logger?.warn?.("storage.s3_provider.disabled", { code: error?.code || "S3_STORAGE_SDK_UNAVAILABLE" });
    }
  }

  return Object.freeze({
    providerManager: manager,
    listProviders: () => manager.list(),
    health: (providerId) => manager.health(providerId),
  });
}
