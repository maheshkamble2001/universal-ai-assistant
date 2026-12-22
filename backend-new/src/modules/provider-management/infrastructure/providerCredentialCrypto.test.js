import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, randomBytes } from "node:crypto";
import { encryptProviderCredential, decryptProviderCredential } from "./providerCredentialCrypto.js";

const key = Buffer.alloc(32, 11);

test("encrypts with a versioned active key ID and decrypts the credential", () => {
  const encrypted = encryptProviderCredential("api-secret", { active: { id: "primary-2026", key }, previous: [] }, "sample-provider");
  assert.match(encrypted.ciphertext, /^v2\.primary-2026\./);
  assert.notEqual(encrypted.ciphertext, "api-secret");
  assert.equal(decryptProviderCredential(encrypted, { active: { id: "primary-2026", key }, previous: [] }, "sample-provider"), "api-secret");
});

test("uses a fresh IV for every encryption", () => {
  const first = encryptProviderCredential("same-secret", key, "sample-provider");
  const second = encryptProviderCredential("same-secret", key, "sample-provider");
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
});

test("decrypts a credential with a previous key during rotation", () => {
  const oldKey = Buffer.alloc(32, 4);
  const oldKeyring = { active: { id: "old-key", key: oldKey }, previous: [] };
  const encrypted = encryptProviderCredential("old-secret", oldKeyring, "sample-provider");
  const rotatingKeyring = {
    active: { id: "new-key", key: Buffer.alloc(32, 5) },
    previous: [{ id: "old-key", key: oldKey }],
  };
  assert.equal(decryptProviderCredential(encrypted, rotatingKeyring, "sample-provider"), "old-secret");
});

test("continues to decrypt legacy unversioned v1 credentials", () => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("uaa:provider-credential:v1:sample-provider", "utf8"));
  const ciphertext = Buffer.concat([cipher.update("legacy-secret", "utf8"), cipher.final()]);
  const legacyRecord = {
    version: 1,
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
  };
  assert.equal(decryptProviderCredential(legacyRecord, key, "sample-provider"), "legacy-secret");
});

test("rejects tampered ciphertext and a different provider identity", () => {
  const encrypted = encryptProviderCredential("api-secret", key, "sample-provider");
  const tampered = { ...encrypted, ciphertext: "v2.legacy." + Buffer.from("tampered").toString("base64") };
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
