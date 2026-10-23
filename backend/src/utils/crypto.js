
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const MAX_DATA_BYTES = 1024 * 1024;

function validateKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error("Encryption key must be a 32-byte Buffer.");
  }
}

function decodeBase64Url(value) {
  if (
    typeof value !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new Error("Invalid Base64URL encoding.");
  }

  const decoded = Buffer.from(value, "base64url");

  if (decoded.toString("base64url") !== value) {
    throw new Error("Invalid Base64URL encoding.");
  }

  return decoded;
}

export function encryptJson(data, key) {
  validateKey(key);

  const plaintext = Buffer.from(JSON.stringify(data), "utf8");

  if (plaintext.length > MAX_DATA_BYTES) {
    throw new Error("JSON data exceeds the 1 MB limit.");
  }

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([
    cipher.update(plaintext),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return {
    version: 1,
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
    tag: tag.toString("base64url"),
  };
}

export function decryptJson(payload, key) {
  validateKey(key);

  if (
    !payload ||
    typeof payload !== "object" ||
    payload.version !== 1 ||
    typeof payload.iv !== "string" ||
    typeof payload.ciphertext !== "string" ||
    typeof payload.tag !== "string"
  ) {
    throw new Error("Invalid encrypted payload.");
  }

  const iv = decodeBase64Url(payload.iv);
  const ciphertext = payload.ciphertext === ""
    ? Buffer.alloc(0)
    : decodeBase64Url(payload.ciphertext);
  const tag = decodeBase64Url(payload.tag);

  if (
    iv.length !== IV_LENGTH ||
    tag.length !== TAG_LENGTH ||
    ciphertext.length > MAX_DATA_BYTES
  ) {
    throw new Error("Invalid encrypted payload size.");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  if (plaintext.length > MAX_DATA_BYTES) {
    throw new Error("Decrypted data exceeds the 1 MB limit.");
  }

  return JSON.parse(plaintext.toString("utf8"));
}
