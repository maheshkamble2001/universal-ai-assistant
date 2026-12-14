import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createStorageRuntime } from "./createStorageRuntime.js";

test("registers the configured server filesystem as the default provider", async () => {
  const rootPath = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-storage-runtime-"));
  try {
    const runtime = createStorageRuntime({ config: { serverStorageRoot: rootPath } });
    assert.equal(runtime.providerManager.getDefaultProviderId(), "server-filesystem");
    assert.deepEqual(runtime.listProviders().map((provider) => provider.id), ["server-filesystem"]);
    assert.equal((await runtime.health())[0].available, true);
  } finally {
    await fs.rm(rootPath, { recursive: true, force: true });
  }
});

test("registers only cloud providers with complete server-side credentials", () => {
  const runtime = createStorageRuntime({ config: {
    supabaseStorageUrl: "https://project.supabase.co",
    supabaseStorageBucket: "user-files",
    supabaseServiceRoleKey: "server-only",
  }, fetchImpl: async () => new Response("{}", { status: 200 }) });
  assert.deepEqual(runtime.listProviders().map((provider) => provider.id), ["supabase-storage"]);
  assert.equal(runtime.listProviders()[0].capabilities.includes("delete"), true);
  assert.equal(JSON.stringify(runtime.listProviders()).includes("server-only"), false);
});

test("does not silently register an incomplete Supabase provider", () => {
  const runtime = createStorageRuntime({ config: {
    supabaseStorageUrl: "https://project.supabase.co",
    supabaseStorageBucket: "user-files",
  } });
  assert.deepEqual(runtime.listProviders(), []);
});
