import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {
  decodeBase64Url,
  decryptJsonPayload,
  encodeBase64Url,
  encryptJsonPayload,
} from "./cryptoPrimitives.js";

Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });

async function createKey() {
  return crypto.subtle.generateKey(
    {name: "AES-GCM", length: 256},
    true,
    ["encrypt", "decrypt"],
  );
}

test("frontend crypto encrypts and decrypts nested JSON", async () => {
  const key = await createKey();
  const value = {user: {id: 7}, items: ["one", 2, true], nullable: null};
  const encrypted = await encryptJsonPayload(value, key);
  assert.equal(encrypted.version, 1);
  assert.deepEqual(await decryptJsonPayload(encrypted, key), value);
});

test("frontend encryption creates a fresh IV for every payload", async () => {
  const key = await createKey();
  const first = await encryptJsonPayload({ok: true}, key);
  const second = await encryptJsonPayload({ok: true}, key);
  assert.notEqual(first.iv, second.iv);
});

test("frontend decryption rejects a wrong key", async () => {
  const key = await createKey();
  const wrongKey = await createKey();
  const encrypted = await encryptJsonPayload({secret: "value"}, key);
  await assert.rejects(decryptJsonPayload(encrypted, wrongKey));
});

test("frontend decryption rejects modified ciphertext", async () => {
  const key = await createKey();
  const encrypted = await encryptJsonPayload({secret: "value"}, key);
  const ciphertext = decodeBase64Url(encrypted.ciphertext);
  ciphertext[0] ^= 1;
  encrypted.ciphertext = encodeBase64Url(ciphertext);
  await assert.rejects(decryptJsonPayload(encrypted, key));
});

test("frontend decryption rejects malformed payloads and encodings", async () => {
  const key = await createKey();
  await assert.rejects(decryptJsonPayload({}, key), /unsupported format/);
  await assert.rejects(
    decryptJsonPayload({version: 1, iv: "*", ciphertext: "", tag: ""}, key),
    /encoding/,
  );
});

test("frontend decryption rejects a modified authentication tag", async () => {
  const key = await createKey();
  const encrypted = await encryptJsonPayload({secret: "value"}, key);
  const tag = decodeBase64Url(encrypted.tag);
  tag[0] ^= 1;
  encrypted.tag = encodeBase64Url(tag);
  await assert.rejects(decryptJsonPayload(encrypted, key));
});

test("frontend encryption rejects non-JSON-serializable top-level values", async () => {
  const key = await createKey();
  await assert.rejects(encryptJsonPayload(undefined, key), /JSON serializable/);
});
