import test from "node:test";
import assert from "node:assert/strict";
import { createStorageProviderManager } from "./createStorageProviderManager.js";

function adapter(id, overrides = {}) {
  return {
    id, type: "test", capabilities: ["store", "fetch"],
    async put(input) { return { key: input.key }; },
    async get(input) { return { key: input.key, body: Buffer.from("file") }; },
    async list() { return []; },
    async delete() { return true; },
    async health() { return { available: true }; },
    ...overrides,
  };
}

test("registers providers and selects the first provider as default", () => {
  const manager = createStorageProviderManager();
  manager.register(adapter("server-filesystem"));
  manager.register(adapter("nas-mounted"));
  assert.equal(manager.getDefaultProviderId(), "server-filesystem");
  assert.deepEqual(manager.list().map((item) => item.id), ["server-filesystem", "nas-mounted"]);
});

test("stores and fetches through the selected provider without exposing provider internals", async () => {
  const manager = createStorageProviderManager();
  manager.register(adapter("cloud-object"));
  assert.deepEqual(await manager.put({ key: "users/1/a.txt" }), { key: "users/1/a.txt" });
  assert.equal((await manager.getFile({ key: "users/1/a.txt" })).body.toString(), "file");
});

test("allows explicit provider selection and rejects unconfigured providers", () => {
  const manager = createStorageProviderManager();
  manager.register(adapter("server-filesystem"));
  manager.register(adapter("cloud-object"));
  assert.equal(manager.select("cloud-object"), "cloud-object");
  assert.throws(() => manager.get("supabase-storage"), { code: "STORAGE_PROVIDER_UNAVAILABLE", statusCode: 503 });
});

test("rejects incomplete adapters and duplicate provider identifiers", () => {
  const manager = createStorageProviderManager();
  assert.throws(() => manager.register({ id: "broken" }), /must implement put/);
  manager.register(adapter("server-filesystem"));
  assert.throws(() => manager.register(adapter("server-filesystem")), /already registered/);
});

test("reports health independently for each provider", async () => {
  const manager = createStorageProviderManager();
  manager.register(adapter("server-filesystem"));
  manager.register(adapter("cloud-object", { async health() { throw Object.assign(new Error("offline"), { code: "CLOUD_OFFLINE" }); } }));
  const status = await manager.health();
  assert.equal(status[0].available, true);
  assert.equal(status[1].available, false);
  assert.equal(status[1].errorCode, "CLOUD_OFFLINE");
});

test("normalizes missing object errors across provider adapters", async () => {
  const manager = createStorageProviderManager();
  manager.register(adapter("cloud-object", {
    async get() { throw Object.assign(new Error("missing"), { name: "NoSuchKey" }); },
  }));
  await assert.rejects(manager.getFile({ key: "users/1/missing.txt" }), {
    code: "STORAGE_FILE_NOT_FOUND",
    statusCode: 404,
  });
});


test("routes a category to its configured provider when healthy", async () => {
  const manager = createStorageProviderManager({
    defaultProviderId: "server-filesystem",
    categoryProviderMap: { image: "supabase-storage" },
  });
  manager.register(adapter("server-filesystem"));
  manager.register(adapter("supabase-storage"));
  assert.equal(await manager.resolveProviderId({ category: "image" }), "supabase-storage");
});

test("uses configured fallback when the default provider is unavailable", async () => {
  const manager = createStorageProviderManager({
    defaultProviderId: "server-filesystem",
    fallbackProviderIds: ["supabase-storage"],
  });
  manager.register(adapter("server-filesystem", { async health() { return { available: false }; } }));
  manager.register(adapter("supabase-storage"));
  assert.equal(await manager.resolveProviderId(), "supabase-storage");
});

test("fails clearly when no configured provider is healthy", async () => {
  const manager = createStorageProviderManager({
    defaultProviderId: "server-filesystem",
    fallbackProviderIds: ["supabase-storage"],
  });
  manager.register(adapter("server-filesystem", { async health() { throw new Error("offline"); } }));
  manager.register(adapter("supabase-storage", { async health() { return { available: false }; } }));
  await assert.rejects(manager.resolveProviderId(), { code: "STORAGE_PROVIDER_UNAVAILABLE", statusCode: 503 });
});

test("updates routing configuration at runtime and validates provider references", async () => {
  const manager = createStorageProviderManager();
  manager.register(adapter("server-filesystem"));
  manager.register(adapter("cloud-object"));
  const routing = manager.updateRoutingConfiguration({
    defaultProviderId: "server-filesystem",
    fallbackProviderIds: ["cloud-object"],
    categoryProviderMap: { image: "cloud-object" },
  });
  assert.deepEqual(routing, {
    defaultProviderId: "server-filesystem",
    fallbackProviderIds: ["cloud-object"],
    categoryProviderMap: { image: "cloud-object" },
  });
  assert.equal(await manager.resolveProviderId({ category: "image" }), "cloud-object");
  assert.throws(() => manager.updateRoutingConfiguration({
    defaultProviderId: "not-configured",
  }), { code: "STORAGE_PROVIDER_UNAVAILABLE", statusCode: 400 });
});
