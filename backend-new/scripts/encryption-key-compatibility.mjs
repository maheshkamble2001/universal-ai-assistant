import "dotenv/config";
import {webcrypto} from "node:crypto";
import {encryptJsonPayload,decryptJsonPayload} from "../../frontend/src/lib/cryptoPrimitives.js";
import {decryptJson,encryptJson} from "../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";

globalThis.crypto = webcrypto;

function readConfiguredKey(value) {
  const raw = String(value || "").trim();
  if (/^[a-fA-F0-9]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  if (/^[A-Za-z0-9_-]{43}$/.test(raw)) {
    const decoded = Buffer.from(raw, "base64url");
    if (decoded.toString("base64url") === raw && decoded.length === 32) return decoded;
  }
  throw new Error(
    "ENCRYPTION_KEY is missing or invalid. Set it in backend-new/.env as 64 hex characters or canonical 43-character base64url (32 bytes)."
  );
}

async function main() {
  const rawKey = readConfiguredKey(process.env.ENCRYPTION_KEY);
  try {
    const frontendKey = await crypto.subtle.importKey(
      "raw", rawKey, {name:"AES-GCM"}, false, ["encrypt","decrypt"]
    );

    const frontendData = {
      source: "frontend",
      userId: 101,
      username: "demo-user",
      message: "Encrypted in frontend, decrypted in backend",
      role: "USER"
    };
    const frontendEncrypted = await encryptJsonPayload(frontendData, frontendKey);
    const backendDecrypted = decryptJson(frontendEncrypted, rawKey);

    const backendData = {
      source: "backend",
      userId: 101,
      message: "Encrypted in backend, decrypted in frontend",
      success: true
    };
    const backendEncrypted = encryptJson(backendData, rawKey);
    const frontendDecrypted = await decryptJsonPayload(backendEncrypted, frontendKey);

    console.log("\n========== CONFIGURED KEY CROSS-RUNTIME TEST ==========");
    console.log("Configured ENCRYPTION_KEY: FOUND (value hidden)");
    console.log("Algorithm: AES-256-GCM");
    console.log("\n[1] FRONTEND -> BACKEND");
    console.log("Frontend original:", JSON.stringify(frontendData, null, 2));
    console.log("Encrypted payload:", JSON.stringify(frontendEncrypted, null, 2));
    console.log("Backend decrypted:", JSON.stringify(backendDecrypted, null, 2));
    console.log("Result:", JSON.stringify(backendDecrypted) === JSON.stringify(frontendData) ? "PASS" : "FAIL");

    console.log("\n[2] BACKEND -> FRONTEND");
    console.log("Backend original:", JSON.stringify(backendData, null, 2));
    console.log("Encrypted payload:", JSON.stringify(backendEncrypted, null, 2));
    console.log("Frontend decrypted:", JSON.stringify(frontendDecrypted, null, 2));
    console.log("Result:", JSON.stringify(frontendDecrypted) === JSON.stringify(backendData) ? "PASS" : "FAIL");

    const passed =
      JSON.stringify(backendDecrypted) === JSON.stringify(frontendData) &&
      JSON.stringify(frontendDecrypted) === JSON.stringify(backendData);
    console.log("\nOVERALL:", passed ? "PASS" : "FAIL");
    if (!passed) process.exitCode = 1;
  } finally {
    rawKey.fill(0);
  }
}

main().catch((error) => {
  console.error("CONFIGURED KEY CROSS-RUNTIME TEST: FAIL");
  console.error(error.message);
  process.exitCode = 1;
});
