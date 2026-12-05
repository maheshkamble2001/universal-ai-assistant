import test from "node:test";
import assert from "node:assert/strict";
import { createRedisSessionStore } from "../../../../src/modules/identity/infrastructure/redisSessionStore.js";

function fakeRedis(overrides = {}) {
  const calls = { set: [], get: [], del: [] };
  return {
    calls,
    async set(...args) { calls.set.push(args); return "OK"; },
    async get(key) { calls.get.push(key); return null; },
    async del(key) { calls.del.push(key); return 1; },
    ...overrides,
  };
}

test("Redis session store saves JSON with an explicit expiry", async () => {
  const redis = fakeRedis();
  const store = createRedisSessionStore({ redis, keyPrefix: "test:session:" });
  const value = { userId: 7, expiresAt: "2026-12-05T12:00:00.000Z" };
  await store.save("session-1", value, 300);
  assert.deepEqual(redis.calls.set, [["test:session:session-1", JSON.stringify(value), "EX", 300]]);
});

test("Redis session store returns parsed session data", async () => {
  const value = { userId: 7, roleId: 2, expiresAt: "2026-12-05T12:00:00.000Z" };
  const redis = fakeRedis({ async get(key) { this.calls.get.push(key); return JSON.stringify(value); } });
  const store = createRedisSessionStore({ redis, keyPrefix: "test:session:" });
  assert.deepEqual(await store.get("session-1"), value);
  assert.deepEqual(redis.calls.get, ["test:session:session-1"]);
});

test("Redis session store deletes malformed cached session JSON", async () => {
  const redis = fakeRedis({ async get() { return "{invalid-json"; } });
  const store = createRedisSessionStore({ redis, keyPrefix: "test:session:" });
  assert.equal(await store.get("session-1"), null);
  assert.deepEqual(redis.calls.del, ["test:session:session-1"]);
});

test("Redis session store returns null for missing sessions", async () => {
  const store = createRedisSessionStore({ redis: fakeRedis() });
  assert.equal(await store.get("missing"), null);
});

test("Redis session store removes a session by its prefixed key", async () => {
  const redis = fakeRedis();
  const store = createRedisSessionStore({ redis, keyPrefix: "test:session:" });
  await store.remove("session-1");
  assert.deepEqual(redis.calls.del, ["test:session:session-1"]);
});

test("Redis session store propagates Redis infrastructure errors", async () => {
  const redis = fakeRedis({ async get() { throw Object.assign(new Error("Redis unavailable"), { code: "ECONNREFUSED" }); } });
  const store = createRedisSessionStore({ redis });
  await assert.rejects(store.get("session-1"), { code: "ECONNREFUSED" });
});

test("Redis session store requires a Redis client with get, set and del", () => {
  assert.throws(() => createRedisSessionStore(), /connected Redis client/i);
  assert.throws(() => createRedisSessionStore({ redis: { get() {}, set() {} } }), /connected Redis client/i);
});
