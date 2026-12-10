import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function assertKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw Object.assign(new Error("A 32-byte ENCRYPTION_KEY is required to manage provider credentials."), {
      code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE",
      status: 503,
    });
  }
}

function associatedData(providerSlug) {
  const slug = String(providerSlug ?? "").trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw Object.assign(new Error("A valid provider slug is required."), { code: "INVALID_PROVIDER_SLUG", status: 400 });
  }
  return Buffer.from("uaa:provider-credential:v1:" + slug, "utf8");
}

export function encryptProviderCredential(plaintext, key, providerSlug) {
  assertKey(key);
  if (typeof plaintext !== "string" || !plaintext.trim() || plaintext.length > 8192) {
    throw Object.assign(new Error("Credential must be a non-empty string up to 8192 characters."), {
      code: "INVALID_PROVIDER_CREDENTIAL", status: 400,
    });
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(associatedData(providerSlug));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Object.freeze({
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    version: 1,
  });
}

export function decryptProviderCredential(record, key, providerSlug) {
  assertKey(key);
  if (!record || record.version !== 1 || typeof record.ciphertext !== "string"
    || typeof record.iv !== "string" || typeof record.authTag !== "string") {
    throw Object.assign(new Error("Stored provider credential is invalid or unsupported."), {
      code: "PROVIDER_CREDENTIAL_INVALID", status: 500,
    });
  }
  const iv = Buffer.from(record.iv, "base64");
  const ciphertext = Buffer.from(record.ciphertext, "base64");
  const authTag = Buffer.from(record.authTag, "base64");
  if (iv.length !== IV_BYTES || authTag.length !== TAG_BYTES || ciphertext.length > 8192) {
    throw Object.assign(new Error("Stored provider credential has an invalid size."), {
      code: "PROVIDER_CREDENTIAL_INVALID", status: 500,
    });
  }
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAAD(associatedData(providerSlug));
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
