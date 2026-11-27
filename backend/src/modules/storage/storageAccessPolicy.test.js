import test from "node:test";
import assert from "node:assert/strict";
import { assertStorageAccess, authorizeStorageAccess } from "./storageAccessPolicy.js";

const grant = (overrides = {}) => ({
  userId: 7,
  modelId: 12,
  scope: "shared",
  permissions: ["read"],
  isEnabled: true,
  ...overrides,
});

test("allows a user and model with an explicit shared-storage grant", () => {
  assert.equal(authorizeStorageAccess({
    userId: 7, modelId: 12, scope: "shared", action: "read",
    grants: [grant()],
  }), true);
});

test("allows a shared grant assigned to all models for that user", () => {
  assert.equal(authorizeStorageAccess({
    userId: 7, modelId: 99, scope: "shared", action: "read",
    grants: [grant({ modelId: null })],
  }), true);
});

test("allows model-specific storage only for its assigned model", () => {
  const modelGrant = grant({ scope: "model", permissions: ["read", "write"] });
  assert.equal(authorizeStorageAccess({
    userId: 7, modelId: 12, scope: "model", action: "write",
    grants: [modelGrant],
  }), true);
  assert.equal(authorizeStorageAccess({
    userId: 7, modelId: 99, scope: "model", action: "write",
    grants: [modelGrant],
  }), false);
});

test("denies by default, and denies disabled, wrong-user, or missing permissions", () => {
  const context = { userId: 7, modelId: 12, scope: "shared", action: "write" };
  assert.equal(authorizeStorageAccess({ ...context, grants: [] }), false);
  assert.equal(authorizeStorageAccess({ ...context, grants: [grant()] }), false);
  assert.equal(authorizeStorageAccess({ ...context, grants: [grant({ isEnabled: false, permissions: ["write"] })] }), false);
  assert.equal(authorizeStorageAccess({ ...context, grants: [grant({ userId: 8, permissions: ["write"] })] }), false);
});

test("rejects invalid authorization context and exposes a 403 on assertion failure", () => {
  assert.throws(() => authorizeStorageAccess({
    userId: 0, modelId: 12, scope: "shared", action: "read", grants: [],
  }), /userId/);
  assert.throws(() => authorizeStorageAccess({
    userId: 7, modelId: 12, scope: "private", action: "read", grants: [],
  }), /scope/);
  assert.throws(() => assertStorageAccess({
    userId: 7, modelId: 12, scope: "shared", action: "delete", grants: [],
  }), (error) => error.statusCode === 403 && error.code === "STORAGE_ACCESS_DENIED");
});
