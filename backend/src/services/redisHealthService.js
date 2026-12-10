import Redis from "ioredis";

function parseInfo(info) {
  const values = {};
  for (const line of String(info || "").split("\n")) {
    const separator = line.indexOf(":");
    if (separator < 1 || line.startsWith("#")) continue;
    values[line.slice(0, separator)] = line.slice(separator + 1).trim();
  }
  return values;
}

function numeric(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function getRedisHealthSnapshot(env = process.env) {
  const url = String(env.REDIS_URL || "").trim();
  if (!url) {
    return {
      status: "DISCONNECTED",
      message: "REDIS_URL is not configured for the legacy backend.",
      version: null,
      mode: null,
      databaseSize: null,
      memoryUsedBytes: null,
      memoryPeakBytes: null,
      connectedClients: null,
      uptimeSeconds: null,
      keyspace: [],
      checkedAt: new Date().toISOString(),
    };
  }

  const redis = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 2500,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    retryStrategy: () => null,
  });

  try {
    await redis.connect();
    const [ping, size, serverInfo, memoryInfo, clientInfo, keyspaceInfo] = await Promise.all([
      redis.ping(),
      redis.dbsize(),
      redis.info("server"),
      redis.info("memory"),
      redis.info("clients"),
      redis.info("keyspace"),
    ]);
    const server = parseInfo(serverInfo);
    const memory = parseInfo(memoryInfo);
    const clients = parseInfo(clientInfo);
    const keyspace = Object.entries(parseInfo(keyspaceInfo)).map(([database, value]) => ({
      database,
      ...Object.fromEntries(value.split(",").map((entry) => {
        const [key, item] = entry.split("=");
        return [key, numeric(item)];
      })),
    }));
    return {
      status: ping === "PONG" ? "CONNECTED" : "DEGRADED",
      version: server.redis_version || null,
      mode: server.redis_mode || "standalone",
      uptimeSeconds: numeric(server.uptime_in_seconds),
      databaseSize: numeric(size),
      memoryUsedBytes: numeric(memory.used_memory),
      memoryPeakBytes: numeric(memory.used_memory_peak),
      connectedClients: numeric(clients.connected_clients),
      keyspace,
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      status: "DEGRADED",
      message: "Redis is configured but could not be reached.",
      errorCode: typeof error?.code === "string" ? error.code : "REDIS_UNAVAILABLE",
      version: null,
      mode: null,
      databaseSize: null,
      memoryUsedBytes: null,
      memoryPeakBytes: null,
      connectedClients: null,
      uptimeSeconds: null,
      keyspace: [],
      checkedAt: new Date().toISOString(),
    };
  } finally {
    if (redis.status !== "end") {
      redis.disconnect();
    }
  }
}
