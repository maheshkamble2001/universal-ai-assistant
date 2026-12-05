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
export function createInfrastructureRouter({ authenticate, redis, config, queueManager = null, cacheService = null } = {}) {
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
