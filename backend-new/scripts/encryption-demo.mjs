import {randomBytes} from "node:crypto";
import {decryptJson,encryptJson} from "../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";

const sampleData = {
  userId: 101,
  username: "demo-user",
  message: "Hello Universal AI Assistant",
  role: "USER",
};

// A fresh, temporary 256-bit key is generated for this demo run.
// It is printed only so the local encryption/decryption round-trip is inspectable.
// Never print or expose real application encryption keys.
const demoKey = randomBytes(32);

try {
  console.log("\n========== AES-256-GCM ENCRYPTION DEMO ==========");
  console.log("\n[1] ORIGINAL DATA");
  console.log(JSON.stringify(sampleData, null, 2));

  console.log("\n[2] TEMPORARY DEMO KEY (HEX - 32 BYTES)");
  console.log(demoKey.toString("hex"));

  const encryptedData = encryptJson(sampleData, demoKey);
  console.log("\n[3] ENCRYPTED PAYLOAD");
  console.log(JSON.stringify(encryptedData, null, 2));

  const decryptedData = decryptJson(encryptedData, demoKey);
  console.log("\n[4] DECRYPTED DATA");
  console.log(JSON.stringify(decryptedData, null, 2));

  const passed = JSON.stringify(decryptedData) === JSON.stringify(sampleData);
  console.log("\n[5] ROUND-TRIP RESULT:", passed ? "PASS" : "FAIL");
  if (!passed) process.exitCode = 1;
} catch (error) {
  console.error("\nENCRYPTION DEMO: FAIL");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  demoKey.fill(0);
}
