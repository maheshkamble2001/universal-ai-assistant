import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createWorkspaceRouter } from "../../../src/modules/workspaces/api/createWorkspaceRouter.js";
function buildApp({ auth, permitted = true } = {}) {
  const app = express(); app.use(express.json());
  const authenticate = (req, res, next) => { if (!auth) return res.status(401).json({ success: false, message: "Authentication is required." }); req.auth = auth; next(); };
  const authorizationService = { hasPermission: async () => permitted };
  const workspaceService = { list: async () => ({ count: 1, rows: [{ id: 1, name: "Team" }] }), create: async input => ({ id: 2, ...input }) };
  app.use("/api/admin/workspaces", createWorkspaceRouter({ authenticate, authorizationService, workspaceService }));
  return app;
}
test("workspace API rejects unauthenticated requests", async () => {
  const response = await request(buildApp()).get("/api/admin/workspaces");
  assert.equal(response.status, 401);
});
test("workspace API rejects requests without workspace permission", async () => {
  const response = await request(buildApp({ auth: { userId: 2, roleId: 2, isMasterAdmin: false }, permitted: false })).get("/api/admin/workspaces");
  assert.equal(response.status, 403);
});
test("workspace API lists workspaces for authorized Master Admin", async () => {
  const response = await request(buildApp({ auth: { userId: 1, roleId: 1, isMasterAdmin: true } })).get("/api/admin/workspaces");
  assert.equal(response.status, 200);
  assert.equal(response.body.data[0].name, "Team");
});
test("workspace API creates a workspace for authenticated owner", async () => {
  const response = await request(buildApp({ auth: { userId: 1, roleId: 1, isMasterAdmin: true } })).post("/api/admin/workspaces").send({ name: "Team Alpha" });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.ownerUserId, 1);
});
