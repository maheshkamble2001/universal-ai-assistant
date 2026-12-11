const PREFIX = "ai:progress:";
const TTL_SECONDS = 180;

export function createAIProgressService({ redis, ttlSeconds = TTL_SECONDS } = {}) {
  if (!redis || typeof redis.get !== "function" || typeof redis.set !== "function") {
    throw new TypeError("A connected Redis client is required for AI progress.");
  }
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 30 || ttlSeconds > 3600) {
    throw new TypeError("ttlSeconds must be between 30 and 3600.");
  }
  const key = (id) => PREFIX + id;
  async function write(id, patch) {
    const current = await get(id) || {
      progress: 0, stage: "Queued", status: "running",
      startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      remainingSeconds: null,
    };
    const next = {
      ...current,
      ...patch,
      progress: Math.max(current.progress || 0, Math.min(100, Math.max(0, Math.round(Number(patch.progress ?? current.progress) || 0)))),
      updatedAt: new Date().toISOString(),
    };
    await redis.set(key(id), JSON.stringify(next), "EX", ttlSeconds);
    return next;
  }
  async function safeWrite(id, patch) {
    try { return await write(id, patch); }
    catch { return null; } // Progress is telemetry; Redis outages must never block AI work.
  }
  async function get(id, ownerUserId = null) {
    const raw = await redis.get(key(id));
    if (!raw) return null;
    try {
      const record = JSON.parse(raw);
      if (ownerUserId != null && Number(record?.ownerUserId) !== Number(ownerUserId)) return null;
      return record;
    } catch { await redis.del?.(key(id)); return null; }
  }
  return Object.freeze({
    get,
    update(id, patch = {}) {
      if (!patch || typeof patch !== "object") throw new TypeError("Progress update must be an object.");
      return safeWrite(id, {
        progress: patch.progress,
        stage: typeof patch.stage === "string" ? patch.stage.slice(0, 120) : undefined,
        status: "running",
        remainingSeconds: Number.isFinite(patch.remainingSeconds) ? Math.max(0, Math.ceil(patch.remainingSeconds)) : null,
        ...(Number.isSafeInteger(Number(patch.ownerUserId)) && Number(patch.ownerUserId) > 0 ? { ownerUserId: Number(patch.ownerUserId) } : {}),
      });
    },
    async complete(id) {
      return safeWrite(id, { progress: 100, stage: "Completed", status: "completed", remainingSeconds: 0 });
    },
    async fail(id, message) {
      return safeWrite(id, { stage: "Failed", status: "failed", error: String(message || "AI request failed.").slice(0, 240), remainingSeconds: null });
    },
  });
}
