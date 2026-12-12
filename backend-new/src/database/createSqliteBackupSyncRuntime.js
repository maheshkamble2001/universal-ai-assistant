import { randomUUID } from "node:crypto";
import { createSqliteBackupSyncWorker } from "./createSqliteBackupSyncWorker.js";
import { createSqliteSyncHttpTransport } from "./createSqliteSyncHttpTransport.js";
import { createSqlitePullApplyEngine } from "./createSqlitePullApplyEngine.js";

function localDeviceId(sqliteConnection, userId) {
  sqliteConnection.exec(`
    CREATE TABLE IF NOT EXISTS app_backup_metadata (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )
  `);
  const key = "device_id:user:" + userId;
  const existing = sqliteConnection.prepare("SELECT value FROM app_backup_metadata WHERE key = ?").get(key)?.value;
  if (existing) return existing;
  const generated = randomUUID();
  sqliteConnection.prepare("INSERT OR IGNORE INTO app_backup_metadata (key, value) VALUES (?, ?)").run(key, generated);
  return sqliteConnection.prepare("SELECT value FROM app_backup_metadata WHERE key = ?").get(key).value;
}

export function createSqliteBackupSyncRuntime({
  sqliteConnection,
  apiBaseUrl,
  tokenRegistry,
  encryptionContext,
  encryptionKey = null,
  modelsBySource = null,
  intervalMs = 15000,
  logger = console,
  fetchImpl = globalThis.fetch,
  createTransport = createSqliteSyncHttpTransport,
  createWorker = createSqliteBackupSyncWorker,
  createPullEngine = createSqlitePullApplyEngine,
} = {}) {
  if (!sqliteConnection?.prepare) throw new TypeError("A writable SQLite connection is required.");
  if (!tokenRegistry || typeof tokenRegistry.getAccessToken !== "function") {
    throw new TypeError("An in-memory authenticated token registry is required.");
  }
  if (!Number.isInteger(intervalMs) || intervalMs < 1000) throw new TypeError("intervalMs must be at least 1000.");

  const transport = createTransport({
    apiBaseUrl,
    getAccessToken: ({ userId }) => tokenRegistry.getAccessToken({ userId }),
    encryptionContext,
    fetchImpl,
  });
  const worker = createWorker({
    sqliteConnection,
    transport,
    encryptionKey,
    isUserAuthenticated: ({ userId }) => Boolean(tokenRegistry.getAccessToken({ userId })),
    logger,
  });
  const pullEngine = modelsBySource
    ? createPullEngine({ sqliteConnection, modelsBySource, encryptionKey })
    : null;

  async function runOnce() {
    const upload = await worker.runOnce();
    let pulled = 0, pullConflicts = 0, pullDuplicates = 0, pullErrors = 0;
    if (pullEngine && typeof transport.pullEvents === "function" && typeof tokenRegistry.getAuthenticatedUserIds === "function") {
      for (const userId of tokenRegistry.getAuthenticatedUserIds()) {
        const deviceId = localDeviceId(sqliteConnection, userId);
        const cursor = pullEngine.getPersistedCursor({ userId, deviceId });
        try {
          const page = await transport.pullEvents({ userId, deviceId, cursor, limit: 50 });
          if (page.events.length || page.nextCursor !== cursor) {
            const result = pullEngine.applyPage({
              userId, deviceId, events: page.events, nextCursor: page.nextCursor,
            });
            pulled += result.applied;
            pullConflicts += result.conflicts;
            pullDuplicates += result.duplicates;
          }
        } catch (error) {
          pullErrors += 1;
          logger?.warn?.("database.sqlite.backup.pull_failed", {
            userId, code: error?.code || "SQLITE_SYNC_PULL_FAILED", message: error?.message,
          });
        }
      }
    }
    return { upload, pull: { applied: pulled, conflicts: pullConflicts, duplicates: pullDuplicates, errors: pullErrors } };
  }

  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await runOnce();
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
    runOnce,
    close() {
      clearInterval(timer);
      transport.close();
    },
  });
}
