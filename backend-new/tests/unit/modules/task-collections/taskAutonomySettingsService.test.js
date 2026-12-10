import test from "node:test";
import assert from "node:assert/strict";
import { createTaskAutonomySettingsService } from "../../../../src/modules/task-collections/application/taskAutonomySettingsService.js";

function setup(initial = null) {
  let saved = initial;
  const repository = {
    async getForUser(userId) { assert.equal(userId, 8); return saved; },
    async saveForUser(userId, value) { assert.equal(userId, 8); saved = value; return value; },
  };
  return { service: createTaskAutonomySettingsService({ repository }), get saved() { return saved; } };
}

test("missing settings default to disabled with no actions", async () => {
  const { service } = setup();
  assert.deepEqual(await service.get(8), { enabled: false, actions: {} });
});

test("user can enable selected actions while preserving existing switches", async () => {
  const { service } = setup({ enabled: false, actions: { create: true } });
  const result = await service.update(8, { enabled: true, actions: { update: true, deleteRequiresConfirmation: true } });
  assert.deepEqual(result, {
    enabled: true,
    actions: { create: true, update: true, deleteRequiresConfirmation: true },
  });
});

test("unsupported settings are rejected", async () => {
  const { service } = setup();
  await assert.rejects(service.update(8, { adminOverride: true }), error => error.code === "AI_AUTONOMY_SETTINGS_INVALID");
  await assert.rejects(service.update(8, { actions: { executeAnything: true } }), error => error.code === "AI_AUTONOMY_SETTINGS_INVALID");
  await assert.rejects(service.update(8, { actions: { create: "yes" } }), error => error.code === "AI_AUTONOMY_SETTINGS_INVALID");
});

test("invalid authenticated user is rejected", async () => {
  const { service } = setup();
  await assert.rejects(service.get(0), error => error.code === "AI_AUTONOMY_SETTINGS_INVALID");
});
