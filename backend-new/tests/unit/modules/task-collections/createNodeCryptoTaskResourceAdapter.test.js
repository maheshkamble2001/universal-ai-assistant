import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createNodeCryptoTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createNodeCryptoTaskResourceAdapter.js";

test("hashes bounded text with SHA-256", async () => {
  const adapter = createNodeCryptoTaskResourceAdapter();
  const result = await adapter.execute({ operation: "HASH_SHA256", input: { value: "hello" } });
  assert.equal(result.algorithm, "sha256");
  assert.equal(result.digest, createHash("sha256").update("hello").digest("hex"));
});

test("generates a valid UUID", async () => {
  const adapter = createNodeCryptoTaskResourceAdapter();
  const result = await adapter.execute({ operation: "GENERATE_UUID" });
  assert.match(result.uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test("rejects unsupported operations and oversized or invalid values", async () => {
  const adapter = createNodeCryptoTaskResourceAdapter();
  await assert.rejects(adapter.execute({ operation: "EXECUTE_CODE", input: {} }), error => error.code === "LIBRARY_OPERATION_NOT_ALLOWED");
  await assert.rejects(adapter.execute({ operation: "HASH_SHA256", input: { value: "x".repeat(10_001) } }), error => error.code === "NODE_CRYPTO_INPUT_INVALID");
  await assert.rejects(adapter.execute({ operation: "HASH_SHA256", input: { value: 123 } }), error => error.code === "NODE_CRYPTO_INPUT_INVALID");
});
