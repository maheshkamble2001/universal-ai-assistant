import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";
const INFO = Buffer.from("universal-ai-assistant/sqlite-backup-payload/v1", "utf8");

export function createSqlitePayloadCipher({ encryptionKey } = {}) {
  const master = Buffer.isBuffer(encryptionKey) ? encryptionKey : Buffer.from(encryptionKey || "");
  if (master.length !== 32) throw new TypeError("A 32-byte ENCRYPTION_KEY is required for SQLite payload encryption.");
  const key = Buffer.from(hkdfSync("sha256", master, Buffer.from("sqlite-backup-payload-salt-v1"), INFO, 32));

  function encrypt(value, associatedData = "queue.row_json") {
    if (value == null) return value;
    const text = String(value);
    if (text.startsWith(PREFIX)) return text;
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(String(associatedData), "utf8"));
    const ciphertext = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url");
  }

  function decrypt(value, associatedData = "queue.row_json") {
    if (value == null) return value;
    const text = String(value);
    if (!text.startsWith(PREFIX)) return text; // additive migration: legacy plaintext remains readable until rewritten
    const payload = Buffer.from(text.slice(PREFIX.length), "base64url");
    if (payload.length < 29) throw Object.assign(new Error("Encrypted SQLite payload is malformed."), { code: "SQLITE_PAYLOAD_CIPHERTEXT_INVALID" });
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const ciphertext = payload.subarray(28);
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAAD(Buffer.from(String(associatedData), "utf8"));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    } catch {
      throw Object.assign(new Error("SQLite payload authentication failed; verify ENCRYPTION_KEY."), { code: "SQLITE_PAYLOAD_DECRYPT_FAILED" });
    }
  }

  return Object.freeze({ encrypt, decrypt, isEncrypted: (value) => typeof value === "string" && value.startsWith(PREFIX) });
}
