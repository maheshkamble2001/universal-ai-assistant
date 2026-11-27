import test from "node:test";
import assert from "node:assert/strict";
import { createModelStorageGateway } from "./modelStorageGateway.js";

const createHarness = ({ grants = [] } = {}) => {
  const calls = [];
  const gateway = createModelStorageGateway({
    getGrants: async () => grants,
    resolveProviderId: async () => "test-cloud",
    putObject: async (input) => { calls.push(["write", input]); return { key: input.key }; },
    getObject: async (input) => { calls.push(["read", input]); return { body: Buffer.from("ok") }; },
    deleteObject: async (input) => { calls.push(["delete", input]); return { deleted: true }; },
    getObjectMetadata: async (input) => { calls.push(["metadata", input]); return { size: 2 }; },
  });
  return { gateway, calls };
};

const grant = (scope, permissions = ["read", "write", "delete"], modelId = null) => ({
  userId: 3, modelId, scope, permissions, isEnabled: true,
});

test("writes and reads shared objects under the shared namespace", async () => {
  const { gateway, calls } = createHarness({ grants: [grant("shared")] });
  await gateway.write({
    userId: 3, modelId: 10, scope: "shared", key: "docs/guide.pdf",
    body: Buffer.from("ok"), contentType: "application/pdf",
  });
  await gateway.read({ userId: 3, modelId: 10, scope: "shared", key: "docs/guide.pdf" });
  assert.equal(calls[0][1].key, "shared/docs/guide.pdf");
  assert.equal(calls[0][1].metadata.ownerUserId, 3);
  assert.equal(calls[0][1].metadata.scope, "shared");
  assert.equal(calls[2][1].key, "shared/docs/guide.pdf");
});

test("isolates model-specific objects by model id", async () => {
  const { gateway, calls } = createHarness({ grants: [grant("model", ["write"], 10)] });
  await gateway.write({
    userId: 3, modelId: 10, scope: "model", key: "context/data.json",
    body: "{}", contentType: "application/json",
  });
  assert.equal(calls[0][1].key, "models/10/context/data.json");
  await assert.rejects(
    gateway.write({
      userId: 3, modelId: 11, scope: "model", key: "context/data.json",
      body: "{}", contentType: "application/json",
    }),
    (error) => error.code === "STORAGE_ACCESS_DENIED",
  );
});

test("denies access without a trusted grant and rejects path traversal", async () => {
  const { gateway, calls } = createHarness();
  await assert.rejects(
    gateway.read({ userId: 3, modelId: 10, scope: "shared", key: "private.txt" }),
    (error) => error.code === "STORAGE_ACCESS_DENIED",
  );
  const granted = createHarness({ grants: [grant("shared")] }).gateway;
  await assert.rejects(
    granted.read({ userId: 3, modelId: 10, scope: "shared", key: "../secret.txt" }),
    /safe relative path/,
  );
  assert.equal(calls.length, 0);
});

test("rejects oversized or unknown-size objects before downloading", async () => {
  let downloaded = false;
  const gateway = createModelStorageGateway({
    getGrants: async () => [grant("shared", ["read"])],
    resolveProviderId: async () => "test-cloud",
    getObjectMetadata: async () => ({ size: 3 * 1024 * 1024 }),
    getObject: async () => { downloaded = true; return {}; },
  });
  await assert.rejects(
    gateway.read({ userId: 3, modelId: 10, scope: "shared", key: "large.pdf" }),
    /2 MiB limit/,
  );
  assert.equal(downloaded, false);
});
