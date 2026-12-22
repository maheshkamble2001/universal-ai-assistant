import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function assertKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw Object.assign(new Error("A 32-byte provider credential encryption key is required."), {
      code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE",
      status: 503,
    });
  }
}

function normalizeKeyring(input) {
  if (Buffer.isBuffer(input)) {
    assertKey(input);
    return { active: { id: "legacy", key: input }, previous: [] };
  }
  const active = input?.active;
  assertKey(active?.key);
  if (typeof active.id !== "string" || !/^[a-zA-Z0-9_-]{1,32}$/.test(active.id)) {
    throw Object.assign(new Error("A valid active provider credential key ID is required."), {
      code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE", status: 503,
    });
  }
  const previous = Array.isArray(input.previous) ? input.previous : [];
  for (const entry of previous) {
    if (!entry || typeof entry.id !== "string" || !/^[a-zA-Z0-9_-]{1,32}$/.test(entry.id)) {
      throw Object.assign(new Error("A valid previous provider credential key ID is required."), {
        code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE", status: 503,
      });
    }
    assertKey(entry.key);
  }
  if (new Set([active, ...previous].map((entry) => entry.id)).size !== previous.length + 1) {
    throw Object.assign(new Error("Provider credential key IDs must be unique."), {
      code: "PROVIDER_CREDENTIAL_ENCRYPTION_UNAVAILABLE", status: 503,
    });
  }
  return { active, previous };
}

function associatedData(providerSlug, version) {
  const slug = String(providerSlug ?? "").trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw Object.assign(new Error("A valid provider slug is required."), { code: "INVALID_PROVIDER_SLUG", status: 400 });
  }
  return Buffer.from("uaa:provider-credential:v" + version + ":" + slug, "utf8");
}

export function encryptProviderCredential(plaintext, keyringInput, providerSlug) {
  const keyring = normalizeKeyring(keyringInput);
  if (typeof plaintext !== "string" || !plaintext.trim() || plaintext.length > 8192) {
    throw Object.assign(new Error("Credential must be a non-empty string up to 8192 characters."), {
      code: "INVALID_PROVIDER_CREDENTIAL", status: 400,
    });
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, keyring.active.key, iv);
  cipher.setAAD(associatedData(providerSlug, 2));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Object.freeze({
    ciphertext: "v2." + keyring.active.id + "." + ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    version: 2,
    keyId: keyring.active.id,
  });
}

export function decryptProviderCredential(record, keyringInput, providerSlug) {
  const keyring = normalizeKeyring(keyringInput);
  if (!record || ![1, 2].includes(record.version) || typeof record.ciphertext !== "string"
    || typeof record.iv !== "string" || typeof record.authTag !== "string") {
    throw Object.assign(new Error("Stored provider credential is invalid or unsupported."), {
      code: "PROVIDER_CREDENTIAL_INVALID", status: 500,
    });
  }
  let ciphertextText = record.ciphertext;
  let candidates = [keyring.active, ...keyring.previous];
  // Infer the envelope version from its authenticated storage prefix. This also
  // keeps older callers that pass a fixed version: 1 wrapper compatible.
  const version = ciphertextText.startsWith("v2.") ? 2 : record.version;
  if (version === 2) {
    const match = /^v2\.([a-zA-Z0-9_-]{1,32})\.([A-Za-z0-9+/]+=*)$/.exec(ciphertextText);
    if (!match) {
      throw Object.assign(new Error("Stored provider credential key version is invalid."), {
        code: "PROVIDER_CREDENTIAL_INVALID", status: 500,
      });
    }
    const keyId = match[1];
    candidates = candidates.filter((entry) => entry.id === keyId);
    ciphertextText = match[2];
    if (!candidates.length) {
      throw Object.assign(new Error("The encryption key required by a stored provider credential is unavailable."), {
        code: "PROVIDER_CREDENTIAL_KEY_UNAVAILABLE", status: 503,
      });
    }
  }
  const iv = Buffer.from(record.iv, "base64");
  const ciphertext = Buffer.from(ciphertextText, "base64");
  const authTag = Buffer.from(record.authTag, "base64");
  if (iv.length !== IV_BYTES || authTag.length !== TAG_BYTES || ciphertext.length > 8192
    || ciphertext.toString("base64") !== ciphertextText) {
    throw Object.assign(new Error("Stored provider credential has an invalid size or encoding."), {
      code: "PROVIDER_CREDENTIAL_INVALID", status: 500,
    });
  }
  let lastError;
  for (const candidate of candidates) {
    try {
      const decipher = createDecipheriv(ALGORITHM, candidate.key, iv);
      decipher.setAAD(associatedData(providerSlug, version));
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    } catch (error) {
      lastError = error;
    }
  }
  throw Object.assign(new Error("Stored provider credential could not be decrypted with the configured keyring."), {
    code: "PROVIDER_CREDENTIAL_DECRYPTION_FAILED", status: 500, cause: lastError,
  });
}
