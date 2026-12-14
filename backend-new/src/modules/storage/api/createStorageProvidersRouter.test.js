import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createStorageProvidersRouter } from "./createStorageProvidersRouter.js";

function setup({ master = true, failSave = false } = {}) {
  let saved = null;
  const provider = { id: "server-filesystem", type: "filesystem", health: async () => ({ available: true }) };
  const manager = {
    get: (id) => id === provider.id ? provider : null,
    getDefaultProviderId: () => "server-filesystem",
    getRoutingConfiguration: () => ({ defaultProviderId: "server-filesystem", fallbackProviderIds: [], categoryProviderMap: {} }),
    updateRoutingConfiguration: (value) => value,
  };
  const AdminSetting = {
    findByPk: async () => saved,
    create: async (value) => { if (failSave) throw new Error("database unavailable"); saved = value; return value; },
  };
  const storageRuntime = {
    providerManager: manager,
    listProviders: () => [{ id: provider.id, type: provider.type }],
    health: async () => [{ id: provider.id, available: true }],
  };
  const app = express();
  app.use(express.json());
  app.use("/api/storage/providers", createStorageProvidersRouter({
    authenticate: (req, _res, next) => {
      req.auth = { userId: 1, roleId: master ? 1 : 2, isMasterAdmin: master };
      next();
    },
    storageRuntime,
    AdminSetting,
  }));
  return { app, provider };
}

test("provider connection test returns safe health result", async () => {
  const { app } = setup();
  const response = await request(app).post("/api/storage/providers/server-filesystem/test").send({});
  assert.equal(response.status, 200);
  assert.equal(response.body.data.available, true);
  assert.equal(typeof response.body.data.latencyMs, "number");
});

test("only Master Admin can save system storage routing", async () => {
  const { app } = setup({ master: false });
  const response = await request(app).put("/api/storage/providers/routing").send({
    routing: { defaultProviderId: "server-filesystem", fallbackProviderIds: [], categoryProviderMap: {} },
  });
  assert.equal(response.status, 403);
  assert.equal(response.body.code, "MASTER_ADMIN_REQUIRED");
});

test("routing save reports persistence failure without exposing internals", async () => {
  const { app } = setup({ failSave: true });
  const response = await request(app).put("/api/storage/providers/routing").send({
    routing: { defaultProviderId: "server-filesystem", fallbackProviderIds: [], categoryProviderMap: {} },
  });
  assert.equal(response.status, 500);
  assert.equal(response.body.code, "STORAGE_ROUTING_SAVE_FAILED");
});
