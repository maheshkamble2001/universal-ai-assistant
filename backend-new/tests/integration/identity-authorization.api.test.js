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
  databaseRuntime: { statuses: () => [], check: async id => ({ id, status: "CONNECTED" }) },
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

test("Admin dashboard requires authentication", async () => {
  await request(app).get("/api/admin/dashboard").expect(401);
});

test("USER cannot access the Admin dashboard", async () => {
  const response = await request(app).get("/api/admin/dashboard")
    .set("Authorization", "Bearer user-token").expect(403);
  assert.equal(response.body.success, false);
});

test("Master Admin can retrieve the Admin dashboard profile", async () => {
  const response = await request(app).get("/api/admin/dashboard")
    .set("Authorization", "Bearer master-token").expect(200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.adminId, 1);
  assert.equal(response.body.data.roleId, 1);
  assert.equal(response.body.data.isMasterAdmin, true);
  assert.deepEqual(response.body.data.admin, {
    id: 1, name: "Master Admin", email: "master@example.test",
  });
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


function createSessionLifecycleApp() {
  const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
  const tokens = {
    "session-a-token": { sub: "1", sid: "session-a", roleId: 1, isMasterAdmin: true },
    "session-b-token": { sub: "1", sid: "session-b", roleId: 1, isMasterAdmin: true },
  };
  const sessions = new Map([
    ["session-a", { id: "session-a", userId: 1, expiresAt, expires_at: expiresAt, isActive: true }],
    ["session-b", { id: "session-b", userId: 1, expiresAt, expires_at: expiresAt, isActive: true }],
  ]);
  const authenticateLifecycle = createAuthMiddleware({
    tokenService: {
      verify(token) {
        const claims = tokens[token];
        if (!claims) throw Object.assign(new Error("Invalid token"), { name: "JsonWebTokenError" });
        return claims;
      },
    },
    sessionStore: {
      async get(id) {
        const session = sessions.get(id);
        return session?.isActive ? { userId: session.userId, expiresAt: session.expiresAt } : null;
      },
      async remove(id) {
        const session = sessions.get(id);
        if (session) session.isActive = false;
      },
    },
    sessionRepository: {
      async findActive(id, userId) {
        const session = sessions.get(id);
        return session?.isActive && session.userId === userId ? { id, expires_at: session.expires_at } : null;
      },
    },
  });
  const lifecycleAuthService = {
    async login() { throw new Error("Not used by this test."); },
    async logout(id) {
      const session = sessions.get(id);
      if (session) session.isActive = false;
      return true;
    },
    async listSessions(userId, currentSessionId) {
      return [...sessions.values()]
        .filter(session => session.userId === userId && session.isActive)
        .map(session => ({ id: session.id, created_at: expiresAt, expires_at: session.expires_at, is_current: session.id === currentSessionId ? 1 : 0 }));
    },
    async revokeOtherSessions(userId, currentSessionId) {
      const ids = [...sessions.values()]
        .filter(session => session.userId === userId && session.isActive && session.id !== currentSessionId)
        .map(session => session.id);
      for (const id of ids) sessions.get(id).isActive = false;
      return { revokedCount: ids.length };
    },
  };
  const lifecycleUserService = {
    async getById(id) {
      return { id, name: "Master Admin", email: "master@example.test", roleId: 1, isMasterAdmin: true, isActive: true };
    },
    async list() { return { count: 0, rows: [] }; },
  };
  const router = createIdentityRouter({
    authService: lifecycleAuthService,
    userService: lifecycleUserService,
    authenticate: authenticateLifecycle,
  });
  return createApp({
    config: { encryptionEnabled: false, corsOrigins: [], jsonBodyLimit: "100kb", isProduction: false, logLevel: "silent" },
    logger: { debug() {}, error() {} },
    databaseRuntime: { statuses: () => [], check: async id => ({ id, status: "CONNECTED" }) },
    identityRuntime: { authenticate: authenticateLifecycle, router },
  });
}

test("logout revokes the active session and blocks subsequent protected profile access", async () => {
  const lifecycleApp = createSessionLifecycleApp();
  await request(lifecycleApp).post("/api/auth/logout")
    .set("Authorization", "Bearer session-a-token").expect(200);
  const response = await request(lifecycleApp).get("/api/auth/me")
    .set("Authorization", "Bearer session-a-token").expect(401);
  assert.match(response.body.message, /Session is invalid or expired/);
});

test("session listing returns only active sessions and marks the current session", async () => {
  const lifecycleApp = createSessionLifecycleApp();
  const response = await request(lifecycleApp).get("/api/auth/sessions")
    .set("Authorization", "Bearer session-a-token").expect(200);
  assert.equal(response.body.data.length, 2);
  assert.equal(response.body.data.find(item => item.id === "session-a").is_current, 1);
  assert.equal(response.body.data.find(item => item.id === "session-b").is_current, 0);
});

test("revoke-other-sessions keeps the current session active and blocks the other session", async () => {
  const lifecycleApp = createSessionLifecycleApp();
  const revoke = await request(lifecycleApp).post("/api/auth/sessions/revoke-others")
    .set("Authorization", "Bearer session-a-token").expect(200);
  assert.equal(revoke.body.data.revokedCount, 1);
  await request(lifecycleApp).get("/api/auth/me")
    .set("Authorization", "Bearer session-a-token").expect(200);
  const revoked = await request(lifecycleApp).get("/api/auth/me")
    .set("Authorization", "Bearer session-b-token").expect(401);
  assert.match(revoked.body.message, /Session is invalid or expired/);
});
