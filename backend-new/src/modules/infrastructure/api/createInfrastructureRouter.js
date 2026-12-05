import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";
function parseInfo(info) {
  const result = {};
  for (const line of String(info || "").split("\n")) {
    const separator = line.indexOf(":");
    if (separator < 1 || line.startsWith("#")) continue;
    result[line.slice(0, separator)] = line.slice(separator + 1).trim();
  }
  return result;
}
function numeric(value) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null; }
export function createInfrastructureRouter({ authenticate, redis, config, queueManager = null, cacheService = null, workerManager = null, identityRuntime = null, getEncryptionSessionStats = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router(), masterAdmin = createMasterAdminMiddleware();
  router.get("/security", authenticate, masterAdmin, (_req, res) => res.json({ success: true, data: {
    transportEncryptionEnabled: Boolean(config?.encryptionEnabled), keyExchange: "ECDH P-256",
    keyDerivation: "HKDF-SHA-256", payloadCipher: "AES-256-GCM", sessionTtlSeconds: 300,
  } }));
  router.get("/redis", authenticate, masterAdmin, async (_req, res) => {
    if (!redis) return res.json({ success: true, data: { status: "DISCONNECTED", databaseSize: null, memoryUsedBytes: null, connectedClients: null, uptimeSeconds: null, keyspace: [] } });
    try {
      const [ping, size, serverInfo, memoryInfo, clientInfo, keyspaceInfo] = await Promise.all([redis.ping(), redis.dbsize(), redis.info("server"), redis.info("memory"), redis.info("clients"), redis.info("keyspace")]);
      const server = parseInfo(serverInfo), memory = parseInfo(memoryInfo), clients = parseInfo(clientInfo);
      const keyspace = Object.entries(parseInfo(keyspaceInfo)).map(([database, value]) => ({ database, ...Object.fromEntries(value.split(",").map((item) => { const [key, val] = item.split("="); return [key, numeric(val)]; })) }));
      return res.json({ success: true, data: { status: ping === "PONG" ? "CONNECTED" : "DEGRADED", version: server.redis_version || null, mode: server.redis_mode || "standalone", uptimeSeconds: numeric(server.uptime_in_seconds), databaseSize: numeric(size), memoryUsedBytes: numeric(memory.used_memory), memoryPeakBytes: numeric(memory.used_memory_peak), connectedClients: numeric(clients.connected_clients), keyspace, checkedAt: new Date().toISOString() } });
    } catch {
      return res.json({ success: true, data: { status: "DEGRADED", databaseSize: null, memoryUsedBytes: null, connectedClients: null, uptimeSeconds: null, keyspace: [] } });
    }
  });
  router.get("/cache", authenticate, masterAdmin, async (_req, res) => {
    if (!redis || !cacheService) return res.json({ success: true, data: { status: "DISCONNECTED", metrics: null, checkedAt: new Date().toISOString() } });
    try {
      const [metrics, memoryInfo] = await Promise.all([cacheService.getStats(), redis.info("memory")]);
      const memory = parseInfo(memoryInfo);
      return res.json({ success: true, data: { status: "CONNECTED", metrics, memoryUsedBytes: numeric(memory.used_memory), checkedAt: new Date().toISOString() } });
    } catch {
      return res.json({ success: true, data: { status: "DEGRADED", metrics: null, checkedAt: new Date().toISOString() } });
    }
  });
  router.get("/auth-sessions", authenticate, masterAdmin, async (_req, res) => {
    if (!identityRuntime?.getSessionStats) return res.json({ success: true, data: { status: "UNAVAILABLE", databaseActiveSessions: null, redisActiveSessions: null, checkedAt: new Date().toISOString() } });
    try {
      const metrics = await identityRuntime.getSessionStats();
      return res.json({ success: true, data: { status: "CONNECTED", ...metrics } });
    } catch {
      return res.json({ success: true, data: { status: "DEGRADED", databaseActiveSessions: null, redisActiveSessions: null, checkedAt: new Date().toISOString() } });
    }
  });
  router.get("/encryption-sessions", authenticate, masterAdmin, async (_req, res) => {
    if (typeof getEncryptionSessionStats !== "function") return res.json({ success: true, data: { status: "UNAVAILABLE", activeSessions: null, maximumSessions: null, ttlLimitMs: null, checkedAt: new Date().toISOString() } });
    try {
      return res.json({ success: true, data: { status: config?.encryptionEnabled ? "CONNECTED" : "DISABLED", ...(await getEncryptionSessionStats()) } });
    } catch {
      return res.json({ success: true, data: { status: "DEGRADED", activeSessions: null, maximumSessions: null, ttlLimitMs: null, checkedAt: new Date().toISOString() } });
    }
  });
  router.get("/workers", authenticate, masterAdmin, async (_req, res) => {
    if (!workerManager) return res.json({ success: true, data: { status: "DISCONNECTED", workers: {}, checkedAt: new Date().toISOString() } });
    try { return res.json({ success: true, data: await workerManager.getHealth() }); }
    catch { return res.json({ success: true, data: { status: "DEGRADED", workers: {}, checkedAt: new Date().toISOString() } }); }
  });
  router.post("/queues/exports", authenticate, masterAdmin, async (req, res) => {
    if (!queueManager) return res.status(503).json({ success: false, message: "Queue service is unavailable." });
    const { format, records, columns } = req.body || {};
    if (!["json", "csv"].includes(format) || !Array.isArray(records) || records.length > 10000) return res.status(400).json({ success: false, message: "Provide json or csv format and no more than 10000 records." });
    if (columns !== undefined && (!Array.isArray(columns) || columns.length > 100 || columns.some((item) => typeof item !== "string" || item.length > 100))) return res.status(400).json({ success: false, message: "Columns must be an array of up to 100 short names." });
    try {
      const job = await queueManager.enqueueExport({ format, records, columns, requestedBy: req.user?.id ?? null });
      return res.status(202).json({ success: true, data: { jobId: String(job.id), queue: "exports", state: "queued" } });
    } catch { return res.status(503).json({ success: false, message: "Unable to queue export job." }); }
  });
  router.post("/queues/aggregate", authenticate, masterAdmin, async (req, res) => {
    if (!queueManager) return res.status(503).json({ success: false, message: "Queue service is unavailable." });
    const { records, field } = req.body || {};
    if (!Array.isArray(records) || records.length > 50000 || typeof field !== "string" || !field.trim() || field.length > 100) return res.status(400).json({ success: false, message: "Provide a field and no more than 50000 records." });
    try {
      const job = await queueManager.enqueueHeavyTask({ operation: "aggregate-counts", records, field, requestedBy: req.user?.id ?? null });
      return res.status(202).json({ success: true, data: { jobId: String(job.id), queue: "heavyTasks", state: "queued" } });
    } catch { return res.status(503).json({ success: false, message: "Unable to queue aggregation job." }); }
  });
  router.get("/jobs", authenticate, masterAdmin, async (req, res) => {
    if (!queueManager) return res.json({ success: true, data: { jobs: [], checkedAt: new Date().toISOString() } });
    const requestedLimit = Number(req.query.limit || 20);
    const limit = Number.isInteger(requestedLimit) ? Math.max(1, Math.min(requestedLimit, 50)) : 20;
    try {
      const jobs = await queueManager.getRecentJobs(limit);
      return res.json({ success: true, data: { jobs, checkedAt: new Date().toISOString() } });
    } catch {
      return res.status(503).json({ success: false, message: "Job monitoring is temporarily unavailable." });
    }
  });
  router.get("/queues", authenticate, masterAdmin, async (_req, res) => {
    if (!queueManager) return res.json({ success: true, data: { status: "DISCONNECTED", queues: {}, message: "Queue monitoring is unavailable because Redis queue runtime is not configured.", checkedAt: new Date().toISOString() } });
    try {
      return res.json({ success: true, data: await queueManager.getHealth() });
    } catch {
      return res.json({ success: true, data: { status: "DEGRADED", queues: {}, message: "Queue metrics could not be retrieved.", checkedAt: new Date().toISOString() } });
    }
  });
  return router;
}
