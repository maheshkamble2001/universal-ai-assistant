
import { randomBytes } from "node:crypto";
import {
  encryptJson,
  decryptJson,
} from "./src/utils/crypto.js";

const key = randomBytes(32);

const originalData = {
  message: "Hello from React",
  userId: 123,
  active: true,
};

const encrypted = encryptJson(originalData, key);
const decrypted = decryptJson(encrypted, key);

console.log("Encrypted payload:", {
  version: encrypted.version,
  hasIV: Boolean(encrypted.iv),
  hasCiphertext: Boolean(encrypted.ciphertext),
  hasTag: Boolean(encrypted.tag),
});

console.log(
  "Decryption successful:",
  JSON.stringify(decrypted) === JSON.stringify(originalData)
);

const tamperedPayload = {
  ...encrypted,
  ciphertext:
    (encrypted.ciphertext[0] === "A" ? "B" : "A") +
    encrypted.ciphertext.slice(1),
};

try {
  decryptJson(tamperedPayload, key);
  console.log("Tampering detection: FAILED");
} catch {
  console.log("Tampering detection: PASSED");
}
