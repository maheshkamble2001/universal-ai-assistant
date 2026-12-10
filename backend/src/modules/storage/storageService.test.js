import test from "node:test";
import assert from "node:assert/strict";
import { clearStorageProviders, registerStorageProvider } from "./storageProviderRegistry.js";
import { putObject, getObject, deleteObject, getStorageUsage } from "./storageService.js";

const createAdapter = () => {
  const calls = [];
  return {
    calls,
    provider: {
      id: "test-provider",
      async putObject(input) { calls.push(["put", input]); return { key: input.key }; },
      async getObject(input) { calls.push(["get", input]); return { body: "data" }; },
      async deleteObject(input) { calls.push(["delete", input]); return { deleted: true }; },
      async getObjectMetadata(input) { calls.push(["metadata", input]); return { size: 4 }; },
      async getUsage() { return { usedBytes: 4, totalBytes: null }; },
    },
  };
};

test("delegates safe object operations to the selected adapter", async () => {
  clearStorageProviders();
  const adapter = createAdapter();
  registerStorageProvider(adapter.provider);

  assert.deepEqual(await putObject({
    providerId: "test-provider", key: "docs/report.pdf", body: Buffer.from("data"),
    contentType: "application/pdf",
  }), { key: "docs/report.pdf" });
  assert.deepEqual(await getObject({ providerId: "test-provider", key: "docs/report.pdf" }), { body: "data" });
  assert.deepEqual(await deleteObject({ providerId: "test-provider", key: "docs/report.pdf" }), { deleted: true });
  assert.deepEqual(await getStorageUsage({ providerId: "test-provider" }), { usedBytes: 4, totalBytes: null });
  assert.equal(adapter.calls.length, 3);
  clearStorageProviders();
});

test("rejects unsafe keys and unsupported bodies before adapter calls", async () => {
  clearStorageProviders();
  const adapter = createAdapter();
  registerStorageProvider(adapter.provider);

  await assert.rejects(
    putObject({ providerId: "test-provider", key: "../secret.txt", body: "x", contentType: "text/plain" }),
    /safe relative path/,
  );
  await assert.rejects(
    putObject({ providerId: "test-provider", key: "safe.txt", body: 123, contentType: "text/plain" }),
    /body must be/,
  );
  assert.equal(adapter.calls.length, 0);
  clearStorageProviders();
});
