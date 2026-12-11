import test from "node:test";
import assert from "node:assert/strict";
import { createAIProgressService } from "../../../../../src/modules/ai/infrastructure/createAIProgressService.js";

function createRedisMock() {
  const values = new Map();
  return {
    values,
    async get(key) { return values.get(key) ?? null; },
    async set(key, value, mode, ttl) {
      assert.equal(mode, "EX");
      assert.ok(Number(ttl) > 0);
      values.set(key, value);
      return "OK";
    },
    async del(key) { return values.delete(key) ? 1 : 0; },
  };
}

test("AI progress service stores, updates and completes progress in Redis", async () => {
  const redis = createRedisMock();
  const service = createAIProgressService({ redis });
  const id = "a3f4a9b2-45a1-4d9e-8d6b-6dcb0a2f72ab";

  await service.update(id, { progress: 12, stage: "Validating request", ownerUserId: 101 });
  const running = await service.get(id);
  assert.equal(await service.get(id, 202), null);
  assert.equal((await service.get(id, 101)).ownerUserId, 101);
  assert.equal(running.progress, 12);
  assert.equal(running.stage, "Validating request");
  assert.equal(running.status, "running");
  assert.ok(running.startedAt);

  await service.update(id, { progress: 68, stage: "Generating AI response" });
  assert.equal((await service.get(id)).progress, 68);

  await service.complete(id);
  const completed = await service.get(id);
  assert.equal(completed.progress, 100);
  assert.equal(completed.stage, "Completed");
  assert.equal(completed.status, "completed");
  assert.equal(completed.remainingSeconds, 0);
});

test("AI progress service records failure without losing progress history", async () => {
  const service = createAIProgressService({ redis: createRedisMock() });
  const id = "b3f4a9b2-45a1-4d9e-8d6b-6dcb0a2f72ab";
  await service.update(id, { progress: 42, stage: "Generating AI response" });
  await service.fail(id, "Provider unavailable");

  const failed = await service.get(id);
  assert.equal(failed.progress, 42);
  assert.equal(failed.status, "failed");
  assert.equal(failed.stage, "Failed");
  assert.equal(failed.error, "Provider unavailable");
});

test("AI progress service validates Redis and TTL configuration", () => {
  assert.throws(() => createAIProgressService(), /connected Redis client/);
  assert.throws(() => createAIProgressService({ redis: { get() {}, set() {} }, ttlSeconds: 10 }), /ttlSeconds/);
});

test("Redis write failures do not interrupt generation progress callbacks", async () => {
  const redis = {
    async get() { return null; },
    async set() { throw new Error("Redis unavailable"); },
  };
  const service = createAIProgressService({ redis });
  await assert.doesNotReject(service.update("c3f4a9b2-45a1-4d9e-8d6b-6dcb0a2f72ab", { progress: 20, stage: "Generating" }));
  await assert.doesNotReject(service.complete("c3f4a9b2-45a1-4d9e-8d6b-6dcb0a2f72ab"));
  await assert.doesNotReject(service.fail("c3f4a9b2-45a1-4d9e-8d6b-6dcb0a2f72ab", "failure"));
});
