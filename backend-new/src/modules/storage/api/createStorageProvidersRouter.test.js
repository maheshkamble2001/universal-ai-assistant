import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createStorageProvidersRouter } from "./createStorageProvidersRouter.js";

const initialRouting = {
  defaultProviderId: "server-filesystem",
  fallbackProviderIds: [],
  categoryProviderMap: {},
};
const nextRouting = {
  defaultProviderId: "server-filesystem",
  fallbackProviderIds: ["nas-mounted"],
  categoryProviderMap: { document: "nas-mounted" },
};

function setup({ master = true, failSave = false, withApproval = true } = {}) {
  let saved = null;
  let activeRouting = structuredClone(initialRouting);
  const approvalCalls = [];
  const provider = { id: "server-filesystem", type: "filesystem", health: async () => ({ available: true }) };
  const nasProvider = { id: "nas-mounted", type: "nas", health: async () => ({ available: true }) };
  const manager = {
    get: (id) => id === provider.id ? provider : id === nasProvider.id ? nasProvider : null,
    getDefaultProviderId: () => activeRouting.defaultProviderId,
    getRoutingConfiguration: () => structuredClone(activeRouting),
    updateRoutingConfiguration: (value) => {
      if (!value || ![provider.id, nasProvider.id].includes(value.defaultProviderId)) {
        throw Object.assign(new Error("Default storage provider is not configured."), { code: "STORAGE_PROVIDER_UNAVAILABLE", statusCode: 400 });
      }
      if (!Array.isArray(value.fallbackProviderIds) || value.fallbackProviderIds.some((id) => ![provider.id, nasProvider.id].includes(id))) {
        throw Object.assign(new Error("Fallback providers must reference configured providers."), { code: "STORAGE_ROUTING_INVALID", statusCode: 400 });
      }
      activeRouting = structuredClone(value);
      return structuredClone(activeRouting);
    },
  };
  const AdminSetting = {
    findByPk: async () => saved,
    create: async (value) => {
      if (failSave) throw new Error("database unavailable");
      saved = { ...value, update: async (next) => Object.assign(saved, next) };
      return saved;
    },
    destroy: async () => { saved = null; },
  };
  const approvalService = withApproval ? {
    submit: async (input, actor) => {
      approvalCalls.push({ method: "submit", input, actor });
      return { requestId: "storage-approval-1", status: "PENDING_APPROVAL", expiresAt: "2030-01-01T00:00:00.000Z" };
    },
    authorizeExecution: async (requestId, envelope, actor) => approvalCalls.push({ method: "authorizeExecution", requestId, envelope, actor }),
    startExecution: async (requestId, actor) => approvalCalls.push({ method: "startExecution", requestId, actor }),
    completeExecution: async (requestId, outcome, actor) => approvalCalls.push({ method: "completeExecution", requestId, outcome, actor }),
  } : null;
  const storageRuntime = {
    providerManager: manager,
    listProviders: () => [{ id: provider.id, type: provider.type }, { id: nasProvider.id, type: nasProvider.type }],
    health: async () => [{ id: provider.id, available: true }, { id: nasProvider.id, available: true }],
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
    approvalService,
  }));
  return { app, manager, approvalCalls, getSaved: () => saved };
}

test("provider connection test returns safe health result", async () => {
  const { app } = setup();
  const response = await request(app).post("/api/storage/providers/server-filesystem/test").send({});
  assert.equal(response.status, 200);
  assert.equal(response.body.data.available, true);
  assert.equal(typeof response.body.data.latencyMs, "number");
});

test("only Master Admin can request system storage routing changes", async () => {
  const { app, approvalCalls } = setup({ master: false });
  const response = await request(app).put("/api/storage/providers/routing").send({ routing: nextRouting });
  assert.equal(response.status, 403);
  assert.equal(response.body.code, "MASTER_ADMIN_REQUIRED");
  assert.equal(approvalCalls.length, 0);
});

test("storage routing remains unchanged until the approval request is authorized", async () => {
  const { app, manager, approvalCalls, getSaved } = setup();

  const pending = await request(app).put("/api/storage/providers/routing").send({ routing: nextRouting });
  assert.equal(pending.status, 202);
  assert.equal(pending.body.approvalRequired, true);
  assert.equal(pending.body.data.approvalRequestId, "storage-approval-1");
  assert.deepEqual(manager.getRoutingConfiguration(), initialRouting);
  assert.equal(getSaved(), null);
  assert.equal(approvalCalls[0].method, "submit");
  assert.equal(approvalCalls[0].input.requestType, "STORAGE_ROUTING");
  assert.deepEqual(approvalCalls[0].input.plan, { routing: nextRouting });

  const applied = await request(app).put("/api/storage/providers/routing").send({
    routing: nextRouting,
    approvalRequestId: "storage-approval-1",
  });
  assert.equal(applied.status, 200);
  assert.deepEqual(manager.getRoutingConfiguration(), nextRouting);
  assert.deepEqual(JSON.parse(getSaved().setting_value), nextRouting);
  assert.deepEqual(approvalCalls.map((call) => call.method), [
    "submit",
    "authorizeExecution",
    "startExecution",
    "completeExecution",
  ]);
  assert.equal(approvalCalls.at(-1).outcome, "SUCCEEDED");
});

test("storage routing fails closed when approval service is unavailable", async () => {
  const { app, manager } = setup({ withApproval: false });
  const response = await request(app).put("/api/storage/providers/routing").send({ routing: nextRouting });
  assert.equal(response.status, 503);
  assert.equal(response.body.code, "APPROVALS_UNAVAILABLE");
  assert.deepEqual(manager.getRoutingConfiguration(), initialRouting);
});

test("routing persistence failure preserves active configuration and marks approval execution failed", async () => {
  const { app, manager, approvalCalls, getSaved } = setup({ failSave: true });

  const pending = await request(app).put("/api/storage/providers/routing").send({ routing: nextRouting });
  assert.equal(pending.status, 202);

  const response = await request(app).put("/api/storage/providers/routing").send({
    routing: nextRouting,
    approvalRequestId: "storage-approval-1",
  });
  assert.equal(response.status, 500);
  assert.equal(response.body.code, "STORAGE_ROUTING_SAVE_FAILED");
  assert.deepEqual(manager.getRoutingConfiguration(), initialRouting);
  assert.equal(getSaved(), null);
  assert.equal(approvalCalls.at(-1).method, "completeExecution");
  assert.equal(approvalCalls.at(-1).outcome, "FAILED");
});
