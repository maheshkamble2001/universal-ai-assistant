
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

function getEncryptionKey() {
  const rawKey = process.env.AI_PROVIDER_ENCRYPTION_KEY;

  if (!rawKey || !/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    throw new Error(
      "AI_PROVIDER_ENCRYPTION_KEY must be a 64-character hexadecimal key."
    );
  }

  const key = Buffer.from(rawKey, "hex");

  if (key.length !== KEY_LENGTH) {
    throw new Error("Invalid AI provider encryption key length.");
  }

  return key;
}

export function encryptApiKey(apiKey) {
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    throw new Error("A valid API key is required.");
  }

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(apiKey, "utf8"),
    cipher.final(),
  ]);

  return {
    encryptedApiKey: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    authTag: cipher.getAuthTag().toString("hex"),
  };
}

export function decryptApiKey({
  encryptedApiKey,
  iv,
  authTag,
}) {
  if (
    typeof encryptedApiKey !== "string" ||
    typeof iv !== "string" ||
    typeof authTag !== "string" ||
    !/^[0-9a-f]+$/i.test(encryptedApiKey) ||
    !/^[0-9a-f]{24}$/i.test(iv) ||
    !/^[0-9a-f]{32}$/i.test(authTag)
  ) {
    throw new Error("Invalid encrypted API key data.");
  }

  const decipher = createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    Buffer.from(iv, "hex")
  );

  decipher.setAuthTag(Buffer.from(authTag, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedApiKey, "hex")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
