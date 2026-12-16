import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createUserSettingsService } from "../../../../src/modules/user-settings/application/createUserSettingsService.js";
import { createUserSettingsRouter } from "../../../../src/modules/user-settings/api/createUserSettingsRouter.js";

function createModels() {
  const settings = new Map();
  const history = [];
  const audit = [];
  const sequelize = { transaction: async (callback) => callback({}) };
  const UserSetting = {
    sequelize,
    async findByPk(id) {
      const value = settings.get(Number(id));
      return value ? { ...value, update: async (patch) => Object.assign(value, patch), get: () => ({ ...value }) } : null;
    },
    async create(value) { settings.set(Number(value.user_id), { ...value }); return value; },
  };
  const UserSettingHistory = {
    async create(value) { history.push({ ...value }); return value; },
    async findAll() { return history.slice().reverse().map((value) => ({ ...value, get: () => ({ ...value }) })); },
  };
  const AuditLog = { async create(value) { audit.push(value); } };
  return { models: { UserSetting, UserSettingHistory, AuditLog }, settings, history, audit };
}

test("GET settings returns defaults for a new account", async () => {
  const { models } = createModels();
  const service = createUserSettingsService({ models });
  const result = await service.get(7);
  assert.equal(result.version, 0);
  assert.equal(result.preferences.responseLanguage, "auto");
  assert.equal(result.preferences.responseStyle, "balanced");
  assert.equal(result.preferences.assistantName, "Aether");
});

test("PATCH settings saves only allowed preferences and records history", async () => {
  const fixture = createModels();
  const service = createUserSettingsService({ models: fixture.models });
  const result = await service.update(7, { responseLanguage: "mr", voiceOutput: true, assistantName: " Aether Prime " });
  assert.equal(result.version, 1);
  assert.deepEqual(result.changedKeys.sort(), ["assistantName", "responseLanguage", "voiceOutput"]);
  assert.equal(result.preferences.assistantName, "Aether Prime");
  assert.equal(fixture.history.length, 1);
  assert.equal(fixture.audit.length, 1);
  assert.equal((await service.get(7)).preferences.responseLanguage, "mr");
});

test("PATCH rejects protected or invalid preference values", async () => {
  const { models } = createModels();
  const service = createUserSettingsService({ models });
  await assert.rejects(service.update(7, { preferredModelProfile: "unapproved-provider" }), { statusCode: 400 });
  await assert.rejects(service.update(7, { voiceOutput: "true" }), { statusCode: 400 });
  await assert.rejects(service.update(7, { assistantName: "   " }), { statusCode: 400 });
  await assert.rejects(service.update(7, { assistantName: "A".repeat(41) }), { statusCode: 400 });
});

test("HTTP routes expose GET, PATCH and history behind authentication", async () => {
  const { models } = createModels();
  const service = createUserSettingsService({ models });
  const app = express();
  app.use(express.json());
  app.use("/api/user-settings", createUserSettingsRouter({
    authenticate: (req, _res, next) => { req.auth = { userId: 12 }; next(); },
    userSettingsService: service,
  }));
  const get = await request(app).get("/api/user-settings");
  assert.equal(get.status, 200);
  const patch = await request(app).patch("/api/user-settings").send({ preferences: { responseLanguage: "mr" } });
  assert.equal(patch.status, 200);
  const history = await request(app).get("/api/user-settings/history?limit=10");
  assert.equal(history.status, 200);
  assert.equal(history.body.data.length, 1);
});
