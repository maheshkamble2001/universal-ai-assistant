import { createSqliteBackupSyncWorker } from "./createSqliteBackupSyncWorker.js";
import { createSqliteSyncHttpTransport } from "./createSqliteSyncHttpTransport.js";

export function createSqliteBackupSyncRuntime({
  sqliteConnection,
  apiBaseUrl,
  tokenRegistry,
  encryptionContext,
  intervalMs = 15000,
  logger = console,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!sqliteConnection?.prepare) throw new TypeError("A writable SQLite connection is required.");
  if (!tokenRegistry || typeof tokenRegistry.getAccessToken !== "function") {
    throw new TypeError("An in-memory authenticated token registry is required.");
  }
  if (!Number.isInteger(intervalMs) || intervalMs < 1000) throw new TypeError("intervalMs must be at least 1000.");

  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl,
    getAccessToken: ({ userId }) => tokenRegistry.getAccessToken({ userId }),
    encryptionContext,
    fetchImpl,
  });
  const worker = createSqliteBackupSyncWorker({
    sqliteConnection,
    transport,
    isUserAuthenticated: ({ userId }) => Boolean(tokenRegistry.getAccessToken({ userId })),
    logger,
  });

  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await worker.runOnce();
    } catch (error) {
      logger?.warn?.("database.sqlite.backup.sync_runtime.failed", {
        code: error?.code || "SQLITE_SYNC_RUNTIME_FAILED",
        message: error?.message,
      });
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref?.();

  return Object.freeze({
    runOnce: () => worker.runOnce(),
    close() {
      clearInterval(timer);
      transport.close();
    },
  });
}
