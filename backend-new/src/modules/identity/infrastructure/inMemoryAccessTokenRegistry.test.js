import test from "node:test";
import assert from "node:assert/strict";
import { createInMemoryAccessTokenRegistry } from "./inMemoryAccessTokenRegistry.js";

test("resolves only unexpired tokens belonging to the requested user", () => {
  let timestamp = 1000;
  const registry = createInMemoryAccessTokenRegistry({ now: () => timestamp });
  registry.set({ userId: 7, sessionId: "s1", accessToken: "token-user-7", expiresAt: 3000 });
  registry.set({ userId: 8, sessionId: "s2", accessToken: "token-user-8", expiresAt: 4000 });
  assert.equal(registry.getAccessToken({ userId: 7 }), "token-user-7");
  assert.equal(registry.getAccessToken({ userId: 8 }), "token-user-8");
  assert.equal(registry.getAccessToken({ userId: 9 }), null);
  timestamp = 3001;
  assert.equal(registry.getAccessToken({ userId: 7 }), null);
});

test("selects the latest-expiring session and supports logout and revoke-others", () => {
  const registry = createInMemoryAccessTokenRegistry({ now: () => 1000 });
  registry.set({ userId: 7, sessionId: "old", accessToken: "old-token", expiresAt: 3000 });
  registry.set({ userId: 7, sessionId: "current", accessToken: "current-token", expiresAt: 5000 });
  registry.set({ userId: 8, sessionId: "other-user", accessToken: "other-token", expiresAt: 5000 });
  assert.equal(registry.getAccessToken({ userId: 7 }), "current-token");
  assert.equal(registry.revokeOtherSessions(7, "current"), 1);
  assert.equal(registry.getAccessToken({ userId: 7 }), "current-token");
  assert.equal(registry.revokeSession("current"), true);
  assert.equal(registry.getAccessToken({ userId: 7 }), null);
  assert.equal(registry.getAccessToken({ userId: 8 }), "other-token");
});

test("rejects malformed or already expired credentials", () => {
  const registry = createInMemoryAccessTokenRegistry({ now: () => 1000 });
  assert.throws(() => registry.set({ userId: 0, sessionId: "s", accessToken: "t", expiresAt: 2000 }));
  assert.throws(() => registry.set({ userId: 1, sessionId: "s", accessToken: "t", expiresAt: 1000 }));
});


test("lists distinct authenticated users without exposing bearer tokens", () => {
  let timestamp = 1000;
  const registry = createInMemoryAccessTokenRegistry({ now: () => timestamp });
  registry.set({ userId: 7, sessionId: "s1", accessToken: "secret-1", expiresAt: 3000 });
  registry.set({ userId: 7, sessionId: "s2", accessToken: "secret-2", expiresAt: 4000 });
  registry.set({ userId: 8, sessionId: "s3", accessToken: "secret-3", expiresAt: 5000 });
  assert.deepEqual(registry.getAuthenticatedUserIds().sort(), [7, 8]);
  timestamp = 4500;
  assert.deepEqual(registry.getAuthenticatedUserIds(), [8]);
});
