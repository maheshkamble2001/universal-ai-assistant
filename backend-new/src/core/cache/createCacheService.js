const CACHE_PREFIX = "cache:";
export function createCacheService({ redis, defaultTtlSeconds = 300 } = {}) {
  if (!redis || typeof redis.get !== "function" || typeof redis.set !== "function") {
    throw new TypeError("A connected Redis client is required.");
  }
  if (!Number.isInteger(defaultTtlSeconds) || defaultTtlSeconds < 1 || defaultTtlSeconds > 86400) {
    throw new TypeError("defaultTtlSeconds must be between 1 and 86400.");
  }
  function key(value) {
    if (typeof value !== "string" || !value.trim() || value.length > 200) {
      throw new TypeError("Cache key must be a non-empty string of at most 200 characters.");
    }
    return CACHE_PREFIX + value.trim();
  }
  return Object.freeze({
    async get(cacheKey) {
      const raw = await redis.get(key(cacheKey));
      if (raw === null) return null;
      try { return JSON.parse(raw); }
      catch { await redis.del(key(cacheKey)); return null; }
    },
    async set(cacheKey, value, ttlSeconds = defaultTtlSeconds) {
      if (!Number.isInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > 86400) {
        throw new TypeError("Cache TTL must be between 1 and 86400 seconds.");
      }
      await redis.set(key(cacheKey), JSON.stringify(value), "EX", ttlSeconds);
      return { stored: true, ttlSeconds };
    },
    async delete(cacheKey) { return (await redis.del(key(cacheKey))) > 0; },
    async getStats() {
      const [statsInfo, keyCount] = await Promise.all([
        redis.info("stats"),
        (async () => {
          let cursor = "0", count = 0;
          do {
            const [next, keys] = await redis.scan(cursor, "MATCH", key("*"), "COUNT", 200);
            cursor = next;
            count += keys.length;
          } while (cursor !== "0");
          return count;
        })(),
      ]);
      const stats = {};
      for (const line of String(statsInfo).split("\n")) {
        const index = line.indexOf(":");
        if (index > 0 && !line.startsWith("#")) stats[line.slice(0, index)] = line.slice(index + 1).trim();
      }
      const hits = Number(stats.keyspace_hits || 0), misses = Number(stats.keyspace_misses || 0);
      const total = hits + misses;
      return {
        namespaceKeys: keyCount, keyspaceHits: hits, keyspaceMisses: misses,
        hitRatePercent: total ? Number(((hits / total) * 100).toFixed(2)) : null,
        evictedKeys: Number(stats.evicted_keys || 0), expiredKeys: Number(stats.expired_keys || 0),
        checkedAt: new Date().toISOString(),
      };
    },
    async clearNamespace() {
      let cursor = "0", removed = 0;
      do {
        const [next, keys] = await redis.scan(cursor, "MATCH", key("*"), "COUNT", 100);
        cursor = next;
        if (keys.length) removed += await redis.del(...keys);
      } while (cursor !== "0");
      return { removed };
    },
  });
}
