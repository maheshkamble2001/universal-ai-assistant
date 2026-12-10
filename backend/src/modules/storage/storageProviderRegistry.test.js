import test from "node:test";
import assert from "node:assert/strict";
import {
  clearStorageProviders,
  getStorageProvider,
  listStorageProviders,
  registerStorageProvider,
  validateStorageProvider,
} from "./storageProviderRegistry.js";

const makeProvider = (id = "test-provider") => ({
  id,
  capabilities: { streaming: false },
  async putObject() {},
  async getObject() {},
  async deleteObject() {},
  async getObjectMetadata() {},
  async getUsage() {},
});

test("registers and retrieves a valid storage provider", () => {
  clearStorageProviders();
  const provider = makeProvider();
  registerStorageProvider(provider);
  assert.equal(getStorageProvider(provider.id), provider);
  assert.deepEqual(listStorageProviders(), [{ id: provider.id, capabilities: { streaming: false } }]);
  clearStorageProviders();
});

test("rejects invalid ids and incomplete adapters", () => {
  assert.throws(() => validateStorageProvider(makeProvider("Bad ID")), /provider id/);
  const incomplete = makeProvider();
  delete incomplete.getUsage;
  assert.throws(() => validateStorageProvider(incomplete), /getUsage/);
});

test("rejects duplicate provider ids", () => {
  clearStorageProviders();
  registerStorageProvider(makeProvider());
  assert.throws(() => registerStorageProvider(makeProvider()), /already registered/);
  clearStorageProviders();
});
