import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { createFilesystemStorageAdapter } from "./createFilesystemStorageAdapter.js";
import { createNasStorageAdapter } from "./createNasStorageAdapter.js";

test("stores, fetches, lists, deletes and health-checks files within its root", async (t) => {
  const rootPath = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-storage-adapter-"));
  t.after(() => fs.rm(rootPath, { recursive: true, force: true }));
  const adapter = createFilesystemStorageAdapter({ rootPath });
  const saved = await adapter.put({ key: "users/42/docs/hello.txt", body: Buffer.from("hello"), contentType: "text/plain" });
  assert.equal(saved.size, 5);
  assert.equal((await adapter.get({ key: "users/42/docs/hello.txt" })).body.toString(), "hello");
  assert.equal((await adapter.list({ prefix: "users/42" })).length, 1);
  assert.equal((await adapter.health()).available, true);
  assert.equal(await adapter.delete({ key: "users/42/docs/hello.txt" }), true);
  assert.equal(await adapter.delete({ key: "users/42/docs/hello.txt" }), false);
});

test("rejects traversal and absolute storage keys", async (t) => {
  const rootPath = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-storage-adapter-"));
  t.after(() => fs.rm(rootPath, { recursive: true, force: true }));
  const adapter = createFilesystemStorageAdapter({ rootPath });
  await assert.rejects(adapter.put({ key: "../outside.txt", body: "x" }), { code: "STORAGE_KEY_INVALID" });
  await assert.rejects(adapter.put({ key: "/outside.txt", body: "x" }), { code: "STORAGE_KEY_INVALID" });
});

test("does not overwrite an existing object", async (t) => {
  const rootPath = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-storage-adapter-"));
  t.after(() => fs.rm(rootPath, { recursive: true, force: true }));
  const adapter = createFilesystemStorageAdapter({ rootPath });
  await adapter.put({ key: "same.txt", body: "first" });
  await assert.rejects(adapter.put({ key: "same.txt", body: "second" }), { code: "EEXIST" });
  assert.equal((await adapter.get({ key: "same.txt" })).body.toString(), "first");
});

test("does not create a missing NAS mount point on the local disk", async (t) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-nas-adapter-"));
  t.after(() => fs.rm(parent, { recursive: true, force: true }));
  const mountPath = path.join(parent, "not-mounted");
  const adapter = createNasStorageAdapter({ rootPath: mountPath });
  await assert.rejects(adapter.put({ key: "users/42/file.txt", body: "must-not-write-locally" }), { code: "ENOENT" });
  await assert.rejects(adapter.list({ prefix: "users/42/" }), { code: "ENOENT" });
  await assert.rejects(adapter.health(), { code: "ENOENT" });
  await assert.rejects(fs.access(mountPath), { code: "ENOENT" });
});
