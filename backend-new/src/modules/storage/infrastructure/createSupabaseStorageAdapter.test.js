import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseStorageAdapter } from "./createSupabaseStorageAdapter.js";

test("uses server-side credentials and supports Supabase object operations", async () => {
  const calls = [];
  const adapter = createSupabaseStorageAdapter({
    url: "https://example.supabase.co", bucket: "user-files", serviceKey: "server-secret",
    fetchImpl: async (url, options = {}) => {
      calls.push({ url, options });
      if (url.endsWith("/object/list/user-files")) return new Response(JSON.stringify([{ name: "hello.txt", metadata: { size: 5 } }]), { status: 200 });
      if (url.endsWith("/bucket/user-files")) return new Response("{}", { status: 200 });
      if (!options.method || options.method === "GET") return new Response("hello", { status: 200, headers: { "content-type": "text/plain" } });
      return new Response("{}", { status: 200 });
    },
  });
  await adapter.put({ key: "users/1/hello.txt", body: Buffer.from("hello"), contentType: "text/plain" });
  assert.equal((await adapter.get({ key: "users/1/hello.txt" })).body.toString(), "hello");
  assert.equal((await adapter.list({ prefix: "users/1" }))[0].key, "users/1/hello.txt");
  assert.equal(await adapter.delete({ key: "users/1/hello.txt" }), true);
  assert.equal((await adapter.health()).available, true);
  assert.equal(calls[0].options.headers.Authorization, "Bearer server-secret");
});

test("rejects unsafe Supabase object keys", async () => {
  const adapter = createSupabaseStorageAdapter({ url: "https://example.supabase.co", bucket: "files", serviceKey: "secret", fetchImpl: async () => new Response("{}", { status: 200 }) });
  await assert.rejects(adapter.get({ key: "../private.txt" }), { code: "STORAGE_KEY_INVALID" });
});

test("recursively lists nested Supabase Storage folders", async () => {
  const adapter = createSupabaseStorageAdapter({
    url: "https://example.supabase.co", bucket: "user-files", serviceKey: "server-secret",
    fetchImpl: async (url, options = {}) => {
      if (!url.endsWith("/object/list/user-files")) return new Response("{}", { status: 200 });
      const body = JSON.parse(options.body || "{}");
      if (body.prefix === "users/7") return new Response(JSON.stringify([{ name: "images", id: null, metadata: null }]), { status: 200 });
      if (body.prefix === "users/7/images") return new Response(JSON.stringify([{ name: "photo.png", id: "file-id", metadata: { size: 123 } }]), { status: 200 });
      return new Response("[]", { status: 200 });
    },
  });
  const items = await adapter.list({ prefix: "users/7/", limit: 10 });
  assert.equal(items.length, 1);
  assert.equal(items[0].key, "users/7/images/photo.png");
  assert.equal(items[0].size, 123);
});
