import test from "node:test";
import assert from "node:assert/strict";
import { createUserSettingsController } from "./createUserSettingsController.js";

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

test("GET returns settings for the authenticated account", async () => {
  const expected = { preferences: { responseStyle: "balanced" }, version: 1 };
  const controller = createUserSettingsController({
    userSettingsService: { get: async (userId) => {
      assert.equal(userId, 12);
      return expected;
    } },
  });
  const res = createResponse();

  await controller.get({ auth: { userId: 12 } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data, expected);
});

test("PATCH updates only the authenticated account and returns saved data", async () => {
  const patch = { responseStyle: "concise" };
  const result = { preferences: patch, version: 2, changedKeys: ["responseStyle"] };
  const controller = createUserSettingsController({
    userSettingsService: { update: async (userId, input) => {
      assert.equal(userId, 7);
      assert.deepEqual(input, patch);
      return result;
    } },
  });
  const res = createResponse();

  await controller.update({ auth: { userId: 7 }, body: { preferences: patch } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, "Personal settings saved.");
  assert.deepEqual(res.body.data, result);
});

test("history is scoped to the authenticated account", async () => {
  const controller = createUserSettingsController({
    userSettingsService: { history: async (userId, limit) => {
      assert.equal(userId, 4);
      assert.equal(limit, "10");
      return [];
    } },
  });
  const res = createResponse();

  await controller.history({ auth: { userId: 4 }, query: { limit: "10" } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data, []);
});

test("controller rejects requests without an authenticated user", async () => {
  const controller = createUserSettingsController({
    userSettingsService: { get: async () => { throw new Error("Must not be called"); } },
  });
  const res = createResponse();

  await controller.get({ auth: null }, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, "AUTH_REQUIRED");
});
