import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../../src/app/app.js";
import { createIdentityRouter } from "../../src/modules/identity/api/createIdentityRouter.js";
import { createIdentityController } from "../../src/modules/identity/api/createIdentityController.js";
import { createAuthMiddleware } from "../../src/modules/identity/api/createAuthMiddleware.js";
import { createAdminUsersRouter } from "../../src/modules/identity/api/createAdminUsersRouter.js";
import { createAuthorizationRouter } from "../../src/modules/authorization/api/createAuthorizationRouter.js";
import { createAuthorizationService } from "../../src/modules/authorization/application/authorizationService.js";

const expiry = new Date(Date.now() + 60_000).toISOString();
const identities = {
  "master-token": { sub: "1", sid: "master-session", roleId: 1, isMasterAdmin: true },
  "user-token": { sub: "2", sid: "user-session", roleId: 2, isMasterAdmin: false },
};
const authenticate = createAuthMiddleware({
  tokenService: {
    verify(token) {
      const claims = identities[token];
      if (!claims) throw Object.assign(new Error("Invalid token"), { name: "JsonWebTokenError" });
      return claims;
    },
  },
  sessionStore: {
    async get(id) {
      const entry = Object.values(identities).find(item => item.sid === id);
      return entry ? { userId: Number(entry.sub), expiresAt: expiry } : null;
    },
  },
  sessionRepository: {
    async findActive(id, userId) {
      const entry = Object.values(identities).find(item => item.sid === id && Number(item.sub) === userId);
      return entry ? { id, expires_at: expiry } : null;
    },
  },
});

const userService = {
  async getById(id) {
    if (id === 1) return { id: 1, name: "Master Admin", email: "master@example.test", roleId: 1, isMasterAdmin: true, isActive: true };
    if (id === 2) return { id: 2, name: "Standard User", email: "user@example.test", roleId: 2, isMasterAdmin: false, isActive: true };
    return null;
  },
  async list() {
    return { count: 1, rows: [{ id: 2, name: "Standard User", email: "user@example.test", roleId: 2, isActive: true }] };
  },
};
const authService = {
  async login({ email, password }) {
    if (email !== "master@example.test" || password !== "correct-password") {
      throw Object.assign(new Error("Invalid email or password."), { code: "INVALID_CREDENTIALS", statusCode: 401 });
    }
    return { accessToken: "master-token", tokenType: "Bearer", user: await userService.getById(1) };
  },
  async logout() { return true; },
  async listSessions() { return []; },
  async revokeOtherSessions() { return { revokedCount: 0 }; },
};
const permissionRepository = {
  async hasPermission(roleId, permissionName) {
    return roleId === 2 && permissionName === "users.read" ? { role_name: "USER", permission_name: permissionName } : null;
  },
  async listPermissions() { return [{ id: 1, name: "users.read", description: null }]; },
  async listPermissionNamesForRole(roleId) { return roleId === 2 ? ["users.read"] : []; },
  async listRoles() { return [{ id: 1, name: "MASTER_ADMIN" }, { id: 2, name: "USER" }]; },
  async createRole(input) { return { id: 3, ...input }; },
  async findRoleById() { return null; },
};
const authorizationService = createAuthorizationService({ permissionRepository });
const identityController = createIdentityController({ authService, userService });
const identityRuntime = {
  authenticate,
  router: createIdentityRouter({ authService, userService, authenticate }),
  authorizationRouter: createAuthorizationRouter({ authorizationService, authenticate }),
  adminUsersRouter: createAdminUsersRouter({ authenticate, authorizationService, identityController }),
};
const app = createApp({
  config: { encryptionEnabled: false, corsOrigins: [], jsonBodyLimit: "100kb", isProduction: false, logLevel: "silent" },
  logger: { debug() {}, error() {} },
  databaseRuntime: { statuses: () => [] },
  identityRuntime,
});

test("login API returns an access token and safe user profile", async () => {
  const response = await request(app).post("/api/auth/login")
    .send({ email: "master@example.test", password: "correct-password" }).expect(200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.accessToken, "master-token");
  assert.equal(response.body.data.user.isMasterAdmin, true);
  assert.equal("password_hash" in response.body.data.user, false);
});

test("login API rejects invalid credentials", async () => {
  const response = await request(app).post("/api/auth/login")
    .send({ email: "master@example.test", password: "wrong-password" }).expect(401);
  assert.equal(response.body.success, false);
});

test("current-user API rejects missing and invalid bearer tokens", async () => {
  await request(app).get("/api/auth/me").expect(401);
  await request(app).get("/api/auth/me").set("Authorization", "Bearer invalid-token").expect(401);
});

test("current-user API returns the authenticated user's profile", async () => {
  const response = await request(app).get("/api/auth/me")
    .set("Authorization", "Bearer master-token").expect(200);
  assert.equal(response.body.data.id, 1);
  assert.equal(response.body.data.isMasterAdmin, true);
});

test("USER is denied all role and permission management APIs", async () => {
  const cases = [
    ["get", "/api/authorization/roles"],
    ["post", "/api/authorization/roles"],
    ["patch", "/api/authorization/roles/3"],
    ["get", "/api/authorization/permissions"],
    ["post", "/api/authorization/permissions"],
    ["get", "/api/authorization/roles/3/permissions"],
    ["put", "/api/authorization/roles/3/permissions"],
  ];
  for (const [method, path] of cases) {
    const response = await request(app)[method](path)
      .set("Authorization", "Bearer user-token")
      .send({ name: "SUPPORT", permissionIds: [1] })
      .expect(403);
    assert.match(response.body.message, /Master Admin/);
  }
});

test("USER cannot access the Admin user listing even with users.read permission", async () => {
  const response = await request(app).get("/api/admin/users")
    .set("Authorization", "Bearer user-token").expect(403);
  assert.match(response.body.message, /Master Admin/);
});

test("USER can still retrieve only menu entries allowed by assigned permissions", async () => {
  const response = await request(app).get("/api/authorization/menus")
    .set("Authorization", "Bearer user-token").expect(200);
  assert.ok(Array.isArray(response.body.data));
  assert.ok(response.body.data.every(item => item.permission === "users.read"));
});

test("Master Admin can access admin user listing", async () => {
  const response = await request(app).get("/api/admin/users")
    .set("Authorization", "Bearer master-token").expect(200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.length, 1);
});

test("unknown API endpoint returns a structured 404 response", async () => {
  const response = await request(app).get("/api/unknown-endpoint").expect(404);
  assert.equal(response.body.success, false);
  assert.equal(response.body.code, "ROUTE_NOT_FOUND");
});
