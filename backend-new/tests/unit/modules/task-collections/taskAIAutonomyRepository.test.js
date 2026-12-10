import test from "node:test";
import assert from "node:assert/strict";
import { createSequelizeTaskAIAutonomyRepository } from "../../../../src/modules/task-collections/infrastructure/sequelizeTaskAIAutonomyRepository.js";

test("missing settings row returns null so autonomy remains disabled", async () => {
  const repository = createSequelizeTaskAIAutonomyRepository({
    TaskAIAutonomySetting: { async findOne() { return null; } },
    TaskAIAuditLog: { async create() { return {}; } },
  });
  assert.equal(await repository.getForUser(12), null);
});

test("settings repository reads the user's action switches", async () => {
  const repository = createSequelizeTaskAIAutonomyRepository({
    TaskAIAutonomySetting: { async findOne() { return { get: () => ({ enabled: true, actions: { create: true } }) }; } },
    TaskAIAuditLog: { async create() { return {}; } },
  });
  assert.deepEqual(await repository.getForUser(12), { enabled: true, actions: { create: true } });
});

test("audit repository maps structured audit metadata without raw task payloads", async () => {
  let inserted;
  const repository = createSequelizeTaskAIAutonomyRepository({
    TaskAIAutonomySetting: { async findOne() { return null; } },
    TaskAIAuditLog: { async create(values) { inserted = values; return values; } },
  });
  await repository.record({
    actorUserId: 12, collectionId: 5, taskId: 99, action: "DELETE",
    source: "AI_AUTONOMOUS", requestId: "req-1", permission: "tasks.ai.delete",
    outcome: "ATTEMPTED", occurredAt: "2026-12-10T10:00:00.000Z",
  });
  assert.equal(inserted.actor_user_id, 12);
  assert.equal(inserted.action, "DELETE");
  assert.equal(inserted.outcome, "ATTEMPTED");
  assert.equal(Object.hasOwn(inserted, "input"), false);
});


test("saving settings returns the normalized API shape", async () => {
  const stored = {
    user_id: 12, enabled: true, actions: { create: true },
    async update(values) { Object.assign(this, values); },
    get() { return { enabled: this.enabled, actions: this.actions }; },
  };
  const repository = createSequelizeTaskAIAutonomyRepository({
    TaskAIAutonomySetting: {
      async findOne() { return null; },
      async findOrCreate() { return [stored, true]; },
    },
    TaskAIAuditLog: { async create() { return {}; } },
  });
  assert.deepEqual(await repository.saveForUser(12, { enabled: true, actions: { create: true } }), {
    enabled: true, actions: { create: true },
  });
});
