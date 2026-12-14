import test from "node:test";
import assert from "node:assert/strict";
import { createS3CompatibleStorageAdapter } from "./createS3CompatibleStorageAdapter.js";

test("uses injected S3-compatible SDK commands for put, get, list, delete and health", async () => {
  const calls = [];
  class PutObjectCommand { constructor(input) { this.input = input; } }
  class GetObjectCommand { constructor(input) { this.input = input; } }
  class DeleteObjectCommand { constructor(input) { this.input = input; } }
  class ListObjectsV2Command { constructor(input) { this.input = input; } }
  const client = { async send(command) {
    calls.push(command);
    if (command instanceof GetObjectCommand) return { Body: Buffer.from("hello"), ContentType: "text/plain" };
    if (command instanceof ListObjectsV2Command) return { Contents: [{ Key: "users/1/a.txt", Size: 5 }] };
    return {};
  } };
  const adapter = createS3CompatibleStorageAdapter({ client, bucket: "bucket", commands: { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } });
  await adapter.put({ key: "users/1/a.txt", body: "hello" });
  assert.equal((await adapter.get({ key: "users/1/a.txt" })).body.toString(), "hello");
  assert.equal((await adapter.list({ prefix: "users/1" })).items.length, 1);
  await adapter.delete({ key: "users/1/a.txt" });
  await adapter.health();
  assert.equal(calls.length, 5);
});

test("rejects unsafe S3-compatible object keys", async () => {
  class Command { constructor(input) { this.input = input; } }
  const client = { async send() { return {}; } };
  const commands = { PutObjectCommand: Command, GetObjectCommand: Command, DeleteObjectCommand: Command, ListObjectsV2Command: Command };
  const adapter = createS3CompatibleStorageAdapter({ client, bucket: "bucket", commands });
  await assert.rejects(adapter.get({ key: "../secret" }), { code: "STORAGE_KEY_INVALID" });
});
