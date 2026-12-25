import { config as loadDotEnv } from "dotenv";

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
import { createGracefulShutdown } from "./core/lifecycle/createGracefulShutdown.js";
import { createGitHubRepositoryRuntime } from "./modules/repository-understanding/infrastructure/createGitHubRepositoryRuntime.js";

async function start() {
  const config = loadConfig();
  const logger = createLogger({ level: config.logLevel });
  let redisConnection = null;
  let identityRuntime = null;
  let queueManager = null;
  let cacheService = null;
  let workerManager = null;

  let githubRepositoryRuntime = null;
  if (config.githubAppId && config.githubPrivateKeyPath) {
    try {
      githubRepositoryRuntime = await createGitHubRepositoryRuntime({
        appId: config.githubAppId,
        privateKeyPath: config.githubPrivateKeyPath,
      });
      logger.info("github.repository.runtime.ready", { readOnly: true });
    } catch (error) {
      logger.warn("github.repository.runtime.disabled", {
        code: error?.code || "GITHUB_REPOSITORY_RUNTIME_INIT_FAILED",
      });
    }
  } else {
    logger.info("github.repository.runtime.not_configured");
  }

  const databaseDefinitions = [...config.databaseConnections];
  const databaseRuntime = createDatabaseRuntime({
    definitions: databaseDefinitions,
    logger,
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
      if (config.isProduction) {
        throw new Error("Redis is required in production; backend startup has been stopped.", { cause: error });
      }
      logger.warn("redis.dependent.features.disabled", { encryptionSessionStorage: "in-memory", reason: "REDIS_UNAVAILABLE" });
    }
  } else {
    if (config.isProduction) {
      throw new Error("REDIS_URL is required in production; backend startup has been stopped.");
    }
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

  const supabaseStatus = databaseRuntime.statuses().find((item) => item.id === "supabase" && item.status === "CONNECTED");
  if (supabaseStatus && redisConnection && config.jwtSecret) {
    try {
      const supabase = databaseRuntime.getSequelize("supabase");
      identityRuntime = createIdentityRuntime({ supabase, neon: supabase, redis: redisConnection.client, jwtSecret: config.jwtSecret, logger });
      logger.info("identity.runtime.ready", { database: "supabase" });
    } catch (error) {
      logger.error("identity.runtime.disabled", { code: error?.code || "IDENTITY_RUNTIME_FAILED", message: error.message });
    }
  } else {
    logger.warn("identity.runtime.disabled", { reason: !supabaseStatus ? "SUPABASE_UNAVAILABLE" : !redisConnection ? "REDIS_UNAVAILABLE" : "JWT_SECRET_NOT_CONFIGURED" });
  }

  const app = createApp({ config, logger, redis: redisConnection?.client || null, databaseRuntime, identityRuntime, queueManager, cacheService, workerManager, githubRepositoryRuntime });
  const server = app.listen(config.port, config.host, () => logger.info("server.started", { host: config.host, port: config.port, environment: config.nodeEnv }));

  const shutdown = createGracefulShutdown({
    server,
    logger,
    timeoutMs: 30_000,
    resources: [
      { name: "database", close: () => databaseRuntime.close() },
      ...(queueManager ? [{ name: "queues", close: () => queueManager.close() }] : []),
      ...(workerManager ? [{ name: "queue-workers", close: () => workerManager.close() }] : []),
      ...(redisConnection ? [{ name: "redis", close: () => redisConnection.close() }] : []),
    ],
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      void shutdown(signal).then((result) => {
        if (result.failed) process.exitCode = 1;
      });
    });
  }

  process.once("unhandledRejection", (reason) => logger.error("process.unhandled_rejection", { message: reason instanceof Error ? reason.message : String(reason) }));
}

start().catch((error) => { process.stderr.write(JSON.stringify({ level: "error", event: "server.startup.failed", message: error.message }) + "\\n"); process.exitCode = 1; });
