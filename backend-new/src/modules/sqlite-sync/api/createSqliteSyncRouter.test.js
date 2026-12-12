import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createSqliteSyncRouter } from "./createSqliteSyncRouter.js";

function createModels() {
  const device = {
    device_id: "device-a", user_id: 7, status: "ACTIVE", registered_at: "now",
    update: async () => {},
  };
  return {
    SyncDevice: {
      findOrCreate: async () => [device, false],
      findOne: async () => device,
    },
    SyncEvent: {
      findOne: async () => null,
      findAll: async () => [],
      create: async () => ({}),
    },
  };
}

function createApp(options = {}) {
  const app = express();
  app.use(express.json());
  const authenticate = (req, _res, next) => { req.auth = { userId: 7 }; next(); };
  app.use("/sqlite-sync", createSqliteSyncRouter({
    models: createModels(), authenticate, encryptionKey: Buffer.alloc(32, 1),
    allowedTables: { neon: ["users"] }, encryptionEnabled: true,
    pullApplyEngine: {
      listConflicts: ({ userId, limit }) => [{ owner: userId, limit }],
      resolveConflict: (args) => args,
    },
    ...options,
  }));
  app.use((error, _req, res, _next) => res.status(error.statusCode || 500).json({ code: error.code || "ERROR" }));
  return app;
}

test("pull endpoint requires authentication and returns an owner-scoped page", async () => {
  let authenticated = false;
  const app = express();
  app.use(express.json());
  app.use("/sqlite-sync", createSqliteSyncRouter({
    models: createModels(),
    authenticate: (req, _res, next) => { authenticated = true; req.auth = { userId: 7 }; next(); },
    encryptionKey: Buffer.alloc(32, 1), allowedTables: { neon: ["users"] }, encryptionEnabled: true,
  }));
  const response = await request(app).post("/sqlite-sync/events/pull").send({ deviceId: "device-a", cursor: "0", limit: 20 });
  assert.equal(authenticated, true);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.events, []);
  assert.equal(response.body.data.nextCursor, "0");
});

test("conflict listing and resolution are scoped to authenticated user", async () => {
  const app = createApp();
  const listed = await request(app).post("/sqlite-sync/conflicts/list").send({ limit: 25 });
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body.data, [{ owner: 7, limit: 25 }]);
  const resolved = await request(app).post("/sqlite-sync/conflicts/resolve").send({ conflictId: 4, strategy: "REMOTE_WINS" });
  assert.equal(resolved.status, 200);
  assert.deepEqual(resolved.body.data, { userId: 7, conflictId: 4, strategy: "REMOTE_WINS" });
});

test("all sync routes are disabled when transport encryption is off", async () => {
  let authenticated = false;
  const app = express();
  app.use(express.json());
  app.use("/sqlite-sync", createSqliteSyncRouter({
    models: createModels(), authenticate: (_req, _res, next) => { authenticated = true; next(); },
    encryptionKey: Buffer.alloc(32, 1), allowedTables: { neon: ["users"] }, encryptionEnabled: false,
  }));
  const response = await request(app).post("/sqlite-sync/events/pull").send({ deviceId: "device-a" });
  assert.equal(response.status, 503);
  assert.equal(response.body.code, "SQLITE_SYNC_ENCRYPTION_REQUIRED");
  assert.equal(authenticated, false);
});
