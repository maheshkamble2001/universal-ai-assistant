import { config as loadDotEnv } from "dotenv";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Load the shared .env first, then let the active environment file override it.
loadDotEnv({ path: ".env" });
const activeEnvironment = process.env.NODE_ENV || "development";
if (activeEnvironment === "development") {
  loadDotEnv({ path: ".env.development", override: true });
} else if (activeEnvironment === "production") {
  loadDotEnv({ path: ".env.production", override: true });
}
import { createApp } from "./app/app.js";
import { loadConfig } from "./core/config/env.js";
import { createLogger } from "./core/logging/logger.js";
import { createRedisClient } from "./core/cache/createRedisClient.js";
import { createDatabaseRuntime } from "./modules/databases/application/databaseRuntime.js";
import { createIdentityRuntime } from "./modules/identity/infrastructure/createIdentityRuntime.js";
import { createQueueManager } from "./core/queues/createQueueManager.js";
import { createCacheService } from "./core/cache/createCacheService.js";
import { createQueueWorkerManager } from "./core/queues/createQueueWorkerManager.js";
import { initializeApplicationSqliteSchema, registerSqliteBackupModels } from "./database/ensureApplicationSqliteSchema.js";
import { createSqliteBackupSyncRuntime } from "./database/createSqliteBackupSyncRuntime.js";
import { installSqliteModelMirror } from "./database/sqliteModelMirror.js";

async function start() {
  const config = loadConfig();
  const logger = createLogger({ level: config.logLevel });
  let redisConnection = null;
  let identityRuntime = null;
  let queueManager = null;
  let cacheService = null;
  let workerManager = null;
  let sqliteBackupSyncRuntime = null;
  let sqliteMirrorSnapshotRetryTimer = null;
  let sqliteJournalReplayTimer = null;
  let sqliteMirrorStatus = null;

  const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
  const sqliteDatabasePath = process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH
    ? path.resolve(process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH)
    : path.resolve(serverDirectory, "../../backend/data/universal-ai-assistant.sqlite");
  let sqliteConnection = null;
  let sqliteBackupModels = null;
  // SQLite backup/failover is intentionally opt-in while the remaining API
  // work is completed. Existing SQLite files and backup data are left intact.
  const sqliteBackupEnabled = process.env.SQLITE_BACKUP_ENABLED === "true";
  if (sqliteBackupEnabled) {
    try {
      // Every installation gets its own local SQLite store. A missing file is
      // created locally; no remote or other-computer SQLite file is assumed.
      mkdirSync(path.dirname(sqliteDatabasePath), { recursive: true });
      sqliteConnection = new Database(sqliteDatabasePath, { readonly: false, timeout: 5000 });
      sqliteConnection.pragma("foreign_keys = ON");
      sqliteConnection.pragma("journal_mode = WAL");
      sqliteConnection.pragma("busy_timeout = 5000");
      const sqliteSchema = initializeApplicationSqliteSchema(sqliteConnection);
      sqliteBackupModels = registerSqliteBackupModels();
      logger.info("database.sqlite.schema.ready", {
        modelCount: sqliteSchema.modelCount,
        tableCount: sqliteSchema.tableCount,
        addedColumns: sqliteSchema.addedColumns.length,
      });
      logger.info("database.sqlite.backup.ready", { mode: "local-read-write-backup-store" });
    } catch (error) {
      try { sqliteConnection?.close(); } catch { /* preserve startup error */ }
      sqliteConnection = null;
      logger.error("database.sqlite.backup.unavailable", {
        code: error?.code || "SQLITE_OPEN_FAILED",
        message: error?.message,
      });
    }
  } else {
    logger.info("database.sqlite.backup.disabled", {
      reason: "SQLITE_BACKUP_ENABLED_NOT_TRUE",
      dataPreserved: true,
    });
  }

  const databaseDefinitions = [
    ...config.databaseConnections,
    ...(sqliteConnection ? [{
      id: "sqlite",
      name: "SQLite Central Backup",
      type: "sqlite",
      role: "backup",
      enabled: true,
      config: {},
    }] : []),
  ];
  const databaseRuntime = createDatabaseRuntime({
    definitions: databaseDefinitions,
    logger,
    sqliteConnection,
    encryptionKey: config.encryptionKey,
    closeOwnedSqliteConnection: true,
  });
  const databaseResults = await databaseRuntime.initialize();
  for (const result of databaseResults) logger.info("database.startup.result", { id: result.id, status: result.status, errorCode: result.lastErrorCode || null });

  if (config.redisUrl) {
    redisConnection = createRedisClient({ url: config.redisUrl, keyPrefix: config.redisKeyPrefix, logger });
    try {
      await redisConnection.connect();
    } catch (error) {
      logger.error("redis.startup.failed", { code: error?.code || "REDIS_CONNECTION_FAILED", message: error.message });
      await redisConnection.close().catch(() => {});
      redisConnection = null;
      logger.warn("redis.dependent.features.disabled", { encryptionSessionStorage: "in-memory", reason: "REDIS_UNAVAILABLE" });
    }
  } else {
    logger.info("redis.not_configured", { encryptionSessionStorage: "in-memory" });
  }

  if (redisConnection) {
    cacheService = createCacheService({ redis: redisConnection.client });
    try {
      queueManager = createQueueManager({ redisUrl: config.redisUrl, logger });
      workerManager = createQueueWorkerManager({ redisUrl: config.redisUrl, logger });
    } catch (error) {
      logger.warn("queues.runtime.disabled", { message: error.message });
      queueManager = null;
      workerManager = null;
    }
  }

  const supabaseIdentityDefinition = config.databaseConnections.find((item) => item.id === "supabase" && item.enabled !== false);
  const supabaseIdentityStatus = databaseRuntime.statuses().find((item) => item.id === "supabase");
  if (supabaseIdentityDefinition && supabaseIdentityStatus?.status === "CONNECTED" && redisConnection && config.jwtSecret) {
    try {
      // Identity and workspace models are now registered against Supabase.
      // Neon remains configured as a legacy data source until its data has been
      // migrated and the connection can be retired in a separately approved step.
      const supabaseIdentityDatabase = databaseRuntime.getSequelize("supabase");
      const availableIdentityTables = await supabaseIdentityDatabase.getQueryInterface().showAllTables();
      const identityTableNames = new Set(availableIdentityTables.map((item) =>
        typeof item === "string" ? item : item.tableName || item.name
      ));
      const requiredIdentityTables = [
        "users", "roles", "permissions", "role_permissions", "auth_sessions",
        "workspaces", "workspace_members",
      ];
      const missingIdentityTables = requiredIdentityTables.filter((name) => !identityTableNames.has(name));
      if (missingIdentityTables.length) {
        throw Object.assign(
          new Error("Supabase identity schema is incomplete. Migrate the existing Neon identity schema and data before enabling these APIs."),
          { code: "SUPABASE_IDENTITY_SCHEMA_INCOMPLETE", missingTables: missingIdentityTables },
        );
      }
      identityRuntime = createIdentityRuntime({
        supabase: supabaseIdentityDatabase,
        redis: redisConnection.client,
        jwtSecret: config.jwtSecret,
        databaseRuntime,
        sqliteConnection,
      });
      logger.info("identity.runtime.ready", { database: "supabase", primaryStatus: supabaseIdentityStatus.status });
    } catch (error) {
      logger.error("identity.runtime.disabled", {
        code: error?.code || "IDENTITY_RUNTIME_FAILED",
        message: error.message,
        missingTables: error?.missingTables || undefined,
      });
    }
  } else {
    logger.warn("identity.runtime.disabled", {
      reason: !supabaseIdentityDefinition ? "SUPABASE_NOT_CONFIGURED"
        : supabaseIdentityStatus?.status !== "CONNECTED" ? "SUPABASE_NOT_CONNECTED"
        : !redisConnection ? "REDIS_UNAVAILABLE" : "JWT_SECRET_NOT_CONFIGURED",
    });
  }

  const app = createApp({ config, logger, redis: redisConnection?.client || null, databaseRuntime, identityRuntime, queueManager, cacheService, workerManager, sqliteConnection });
  if (sqliteConnection && config.encryptionKey) {
    try {
      const expectedMirrorDatabaseIds = ["neon", "prisma", "supabase"]
        .filter((id) => config.databaseConnections.some((definition) => definition.id === id && definition.enabled !== false));
      const getAvailableSequelizeConnections = () => {
        const available = [];
        for (const id of expectedMirrorDatabaseIds) {
          try {
            const sequelize = databaseRuntime.getSequelize(id);
            if (sequelize) available.push({ id, sequelize });
          } catch (error) {
            logger.warn("database.sqlite.model_mirror.source_unavailable", {
              databaseId: id, code: error?.code || "DATABASE_UNAVAILABLE",
            });
          }
        }
        return available;
      };
      const sequelizeConnections = getAvailableSequelizeConnections();
      sqliteMirrorStatus = installSqliteModelMirror({
        sqliteConnection, sequelizeConnections, getSequelizeConnections: getAvailableSequelizeConnections,
        encryptionKey: config.encryptionKey, logger,
      });
      logger.info("database.sqlite.model_mirror.ready", {
        hookedDatabases: sqliteMirrorStatus.hookedDatabases, hookedModels: sqliteMirrorStatus.hookedModels,
        payloadEncryption: "AES-256-GCM",
      });
      let snapshotAttempts = 0;
      const runMirrorSnapshot = async () => {
        snapshotAttempts += 1;
        const snapshot = await sqliteMirrorStatus.bootstrapExistingRows({ batchSize: 200 });
        logger.info("database.sqlite.model_mirror.snapshot.completed", {
          scanned: snapshot.scanned, mirrored: snapshot.mirrored,
          skipped: snapshot.skipped, failedModels: snapshot.failedModels,
          attempt: snapshotAttempts,
        });
        if ((snapshot.failedModels > 0 || snapshot.availableDatabases < expectedMirrorDatabaseIds.length) && snapshotAttempts < 20) {
          sqliteMirrorSnapshotRetryTimer = setTimeout(() => {
            void runMirrorSnapshot().catch((error) => logger.warn("database.sqlite.model_mirror.snapshot.retry_failed", {
              code: error?.code || "SQLITE_SNAPSHOT_FAILED", message: error?.message,
            }));
          }, Math.min(snapshotAttempts * 60000, 300000));
          sqliteMirrorSnapshotRetryTimer.unref?.();
        }
      };
      void runMirrorSnapshot().catch((error) => {
        logger.warn("database.sqlite.model_mirror.snapshot.failed", {
          code: error?.code || "SQLITE_SNAPSHOT_FAILED", message: error?.message,
        });
      });
    } catch (error) {
      logger.warn("database.sqlite.model_mirror.disabled", {
        code: error?.code || "SQLITE_MODEL_MIRROR_INIT_FAILED", message: error.message,
      });
    }
  } else if (sqliteConnection) {
    logger.warn("database.sqlite.model_mirror.disabled", { reason: "ENCRYPTION_KEY_REQUIRED_FOR_LOCAL_PAYLOAD_ENCRYPTION" });
  }
  if (sqliteConnection && config.encryptionKey) {
    let replayRunning = false;
    sqliteJournalReplayTimer = setInterval(async () => {
      if (replayRunning) return;
      replayRunning = true;
      try {
        // Refresh hooks for databases that may have reconnected and retry only
        // tables whose initial snapshot previously failed.
        await sqliteMirrorStatus?.bootstrapExistingRows({ batchSize: 200 });
        const replay = await databaseRuntime.replayPendingWrites({ limit: 100, maxAttempts: 100 });
        if (replay.applied || replay.conflicts || replay.dead) {
          logger.info("database.sqlite.write_journal.replay", replay);
        }
      } catch (error) {
        logger.warn("database.sqlite.write_journal.replay_failed", {
          code: error?.code || "SQLITE_JOURNAL_REPLAY_FAILED", message: error?.message,
        });
      } finally {
        replayRunning = false;
      }
    }, 30000);
    sqliteJournalReplayTimer.unref?.();
  }
  if (config.sqliteSyncApiUrl) {
    if (sqliteConnection && identityRuntime?.syncAccessTokens && config.encryptionEnabled && config.encryptionKey) {
      try {
        sqliteBackupSyncRuntime = createSqliteBackupSyncRuntime({
          sqliteConnection,
          apiBaseUrl: config.sqliteSyncApiUrl,
          tokenRegistry: identityRuntime.syncAccessTokens,
          encryptionContext: config.encryptionContext,
          encryptionKey: config.encryptionKey,
          modelsBySource: sqliteBackupModels ? {
            ...sqliteBackupModels,
            supabase: {
              ...sqliteBackupModels.supabase,
              ...(sqliteBackupModels.supabase.taskCollections || {}),
              ...(sqliteBackupModels.supabase.notifications || {}),
            },
          } : null,
          logger,
        });
        logger.info("database.sqlite.backup.sync_runtime.ready", { intervalMs: 15000, authentication: "active-user-session-only" });
      } catch (error) {
        logger.warn("database.sqlite.backup.sync_runtime.disabled", { code: error?.code || "SQLITE_SYNC_RUNTIME_INIT_FAILED", message: error.message });
      }
    } else {
      logger.warn("database.sqlite.backup.sync_runtime.disabled", {
        reason: !sqliteConnection ? "SQLITE_UNAVAILABLE" : !identityRuntime ? "IDENTITY_RUNTIME_UNAVAILABLE" : !config.encryptionEnabled || !config.encryptionKey ? "TRANSPORT_ENCRYPTION_NOT_CONFIGURED" : "AUTH_TOKEN_REGISTRY_UNAVAILABLE",
      });
    }
  } else {
    logger.info("database.sqlite.backup.sync_runtime.not_configured", { env: "SQLITE_SYNC_API_URL" });
  }
  const server = app.listen(config.port, config.host, () => logger.info("server.started", { host: config.host, port: config.port, environment: config.nodeEnv }));

  let closing = false;
  async function shutdown(signal) {
    if (closing) return;
    closing = true;
    logger.info("server.shutdown.started", { signal });
    server.close(async (error) => {
      if (error) { logger.error("server.shutdown.failed", { message: error.message }); process.exitCode = 1; }
      try {
        if (sqliteMirrorSnapshotRetryTimer) clearTimeout(sqliteMirrorSnapshotRetryTimer);
        if (sqliteJournalReplayTimer) clearInterval(sqliteJournalReplayTimer);
        sqliteBackupSyncRuntime?.close();
        identityRuntime?.syncAccessTokens?.clear();
        await Promise.all([databaseRuntime.close(), queueManager?.close(), workerManager?.close(), redisConnection?.close()]);
      }
      catch (shutdownError) { logger.error("infrastructure.shutdown.failed", { message: shutdownError.message }); process.exitCode = 1; }
    });
  }
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => { void shutdown(signal); });
  process.once("unhandledRejection", (reason) => logger.error("process.unhandled_rejection", { message: reason instanceof Error ? reason.message : String(reason) }));
}
start().catch((error) => { process.stderr.write(JSON.stringify({ level: "error", event: "server.startup.failed", message: error.message }) + "\\n"); process.exitCode = 1; });
