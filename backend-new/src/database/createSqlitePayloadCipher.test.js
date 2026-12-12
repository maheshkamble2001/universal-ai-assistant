import test from "node:test";
import assert from "node:assert/strict";
import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";

test("encrypts payloads with authenticated AES-256-GCM and decrypts them", () => {
  const cipher = createSqlitePayloadCipher({ encryptionKey: Buffer.alloc(32, 3) });
  const encrypted = cipher.encrypt(JSON.stringify({ secret: "private" }));
  assert.equal(cipher.isEncrypted(encrypted), true);
  assert.notEqual(encrypted.includes("private"), true);
  assert.equal(cipher.decrypt(encrypted), JSON.stringify({ secret: "private" }));
});

test("authenticates ciphertext and associated-data context", () => {
  const cipher = createSqlitePayloadCipher({ encryptionKey: Buffer.alloc(32, 4) });
  const encrypted = cipher.encrypt("payload", "queue.row_json");
  assert.throws(() => cipher.decrypt(encrypted, "conflict.remote_record_json"), { code: "SQLITE_PAYLOAD_DECRYPT_FAILED" });
  const otherKey = createSqlitePayloadCipher({ encryptionKey: Buffer.alloc(32, 5) });
  assert.throws(() => otherKey.decrypt(encrypted), { code: "SQLITE_PAYLOAD_DECRYPT_FAILED" });
});

test("keeps legacy plaintext readable and rejects invalid key lengths", () => {
  const cipher = createSqlitePayloadCipher({ encryptionKey: Buffer.alloc(32, 6) });
  assert.equal(cipher.decrypt('{"legacy":true}'), '{"legacy":true}');
  assert.throws(() => createSqlitePayloadCipher({ encryptionKey: Buffer.alloc(16) }), /32-byte ENCRYPTION_KEY/);
});
