import test from "node:test";
import assert from "node:assert/strict";
import { encryptProviderCredential, decryptProviderCredential } from "./providerCredentialCrypto.js";

const key = Buffer.alloc(32, 11);

test("encrypts and decrypts a provider credential", () => {
  const encrypted = encryptProviderCredential("api-secret", key, "sample-provider");
  assert.notEqual(encrypted.ciphertext, "api-secret");
  assert.equal(decryptProviderCredential(encrypted, key, "sample-provider"), "api-secret");
});

test("uses a fresh IV for every encryption", () => {
  const first = encryptProviderCredential("same-secret", key, "sample-provider");
  const second = encryptProviderCredential("same-secret", key, "sample-provider");
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
});

test("rejects tampered ciphertext and a different provider identity", () => {
  const encrypted = encryptProviderCredential("api-secret", key, "sample-provider");
  const tampered = { ...encrypted, ciphertext: Buffer.from("tampered").toString("base64") };
  assert.throws(() => decryptProviderCredential(tampered, key, "sample-provider"));
  assert.throws(() => decryptProviderCredential(encrypted, key, "other-provider"));
});

test("requires a valid encryption key and credential", () => {
  assert.throws(() => encryptProviderCredential("api-secret", null, "sample-provider"), {
    code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE",
  });
  assert.throws(() => encryptProviderCredential("", key, "sample-provider"), {
    code: "INVALID_PROVIDER_CREDENTIAL",
  });
});
