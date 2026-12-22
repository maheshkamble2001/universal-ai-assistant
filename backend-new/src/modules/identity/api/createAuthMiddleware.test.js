import test from "node:test";
import assert from "node:assert/strict";
import { createAuthMiddleware } from "./createAuthMiddleware.js";

function response() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
}

function setup({ token = "valid-token", session = null, persisted = null } = {}) {
  const calls = { verified: [], next: 0, errors: [] };
  const middleware = createAuthMiddleware({
    tokenService: {
      verify(value) {
        calls.verified.push(value);
        if (value !== token) throw Object.assign(new Error("bad token"), { name: "JsonWebTokenError" });
        return { sub: "42", sid: "session-1", roleId: 1, isMasterAdmin: true };
      },
    },
    sessionStore: {
      async get() {
        return session || { userId: 42, expiresAt: new Date(Date.now() + 60_000).toISOString() };
      },
    },
    sessionRepository: {
      async findActive() {
        return persisted || { expires_at: new Date(Date.now() + 60_000).toISOString() };
      },
    },
    isProduction: false,
  });
  return { middleware, calls };
}

test("authenticates with the HttpOnly cookie when no bearer token is supplied", async () => {
  const { middleware, calls } = setup();
  const req = { headers: { cookie: "aether_session=valid-token" } };
  const res = response();
  await middleware(req, res, () => { calls.next += 1; });
  assert.equal(calls.verified[0], "valid-token");
  assert.equal(calls.next, 1);
  assert.equal(req.auth.userId, 42);
});

test("keeps bearer authentication compatible and gives it precedence during migration", async () => {
  const { middleware, calls } = setup({ token: "bearer-token" });
  const req = { headers: { cookie: "aether_session=stale-cookie", authorization: "Bearer bearer-token" } };
  const res = response();
  await middleware(req, res, () => { calls.next += 1; });
  assert.equal(calls.verified[0], "bearer-token");
  assert.equal(calls.next, 1);
});

test("rejects requests without cookie or bearer credentials", async () => {
  const { middleware, calls } = setup();
  const res = response();
  await middleware({ headers: {} }, res, () => { calls.next += 1; });
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, "AUTHENTICATION_REQUIRED");
  assert.equal(calls.next, 0);
});

test("rejects invalid cookie credentials", async () => {
  const { middleware, calls } = setup();
  const res = response();
  await middleware({ headers: { cookie: "aether_session=wrong" } }, res, () => { calls.next += 1; });
  assert.equal(res.statusCode, 401);
  assert.equal(calls.next, 0);
});

test("uses the production host-prefixed cookie name", async () => {
  const calls = { next: 0 };
  const middleware = createAuthMiddleware({
    tokenService: { verify: () => ({ sub: "42", sid: "session-1", roleId: 1 }) },
    sessionStore: { get: async () => ({ userId: 42, expiresAt: new Date(Date.now() + 60_000).toISOString() }) },
    sessionRepository: { findActive: async () => ({ expires_at: new Date(Date.now() + 60_000).toISOString() }) },
    isProduction: true,
  });
  await middleware(
    { headers: { cookie: "__Host-aether_session=production-token" } },
    response(),
    () => { calls.next += 1; },
  );
  assert.equal(calls.next, 1);
});
