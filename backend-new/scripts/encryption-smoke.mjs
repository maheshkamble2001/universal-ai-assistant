import {
  createDecipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync
} from "node:crypto";

const baseUrl = (process.env.API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");
const hkdfInfo = Buffer.from("universal-ai-assistant:v1", "utf8");

function decryptJson(payload, key) {
  if (!payload || payload.version !== 1) {
    throw new Error("API response is not a supported encrypted payload.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(payload.iv, "base64url")
  );
  decipher.setAuthTag(Buffer.from(payload.tag, "base64url"));

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64url")),
    decipher.final()
  ]);

  return JSON.parse(plaintext.toString("utf8"));
}

async function readJson(response) {
  const body = await response.json().catch(() => null);
  if (!body) {
    throw new Error(`Expected JSON from API (HTTP ${response.status}).`);
  }
  return body;
}

async function main() {
  const clientKeyPair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const clientPublicKey = clientKeyPair.publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64url");

  const sessionResponse = await fetch(`${baseUrl}/crypto/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clientPublicKey })
  });

  const sessionBody = await readJson(sessionResponse);
  if (!sessionResponse.ok || !sessionBody.success || !sessionBody.data?.sessionId) {
    throw new Error(
      `Encrypted session creation failed (HTTP ${sessionResponse.status}): ${JSON.stringify(sessionBody)}`
    );
  }

  const session = sessionBody.data;
  const serverPublicKey = createPublicKey({
    key: Buffer.from(session.serverPublicKey, "base64url"),
    format: "der",
    type: "spki"
  });

  const sharedSecret = diffieHellman({
    privateKey: clientKeyPair.privateKey,
    publicKey: serverPublicKey
  });

  const sessionKey = Buffer.from(hkdfSync(
    "sha256",
    sharedSecret,
    Buffer.from(session.salt, "base64url"),
    hkdfInfo,
    32
  ));
  sharedSecret.fill(0);

  try {
    const healthResponse = await fetch(`${baseUrl}/health`, {
      method: "GET",
      headers: { "x-crypto-session-id": session.sessionId }
    });

    const encryptedBody = await readJson(healthResponse);
    const health = decryptJson(encryptedBody, sessionKey);

    if (!healthResponse.ok || health.success !== true) {
      throw new Error(
        `Encrypted health check failed (HTTP ${healthResponse.status}): ${JSON.stringify(health)}`
      );
    }

    if (health.encryptionEnabled !== true) {
      throw new Error("Health endpoint did not report encryptionEnabled=true.");
    }

    console.log("ENCRYPTED API E2E: PASS");
    console.log("HTTP STATUS:", healthResponse.status);
    console.log("ENCRYPTION ENABLED:", health.encryptionEnabled);
    console.log("AUTHENTICATION ENABLED:", health.authenticationEnabled);
    console.log("DATABASES:", (health.databases || []).map(({ id, status }) => ({
      id,
      status
    })));
  } finally {
    sessionKey.fill(0);
  }
}

main().catch(error => {
  console.error("ENCRYPTED API E2E: FAIL");
  console.error(error.message);
  process.exitCode = 1;
});
