
import {
  createCipheriv,
  createDecipheriv,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  createPublicKey,
} from "node:crypto";

const BASE_URL = "http://localhost:5000";
const HKDF_INFO = Buffer.from(
  "universal-ai-assistant:v1",
  "utf8",
);

function encryptJson(value, key) {
  const iv = Buffer.from(
    cryptoRandomBytes(12),
  );

  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([
    cipher.update(plaintext),
    cipher.final(),
  ]);

  return {
    version: 1,
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
  };
}

function cryptoRandomBytes(size) {
  // Generate cryptographically secure random bytes.
  return requireRandomBytes(size);
}

import { randomBytes as requireRandomBytes } from "node:crypto";

function decryptJson(envelope, key) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(envelope.iv, "base64url"),
  );

  decipher.setAuthTag(
    Buffer.from(envelope.tag, "base64url"),
  );

  const plaintext = Buffer.concat([
    decipher.update(
      Buffer.from(envelope.ciphertext, "base64url"),
    ),
    decipher.final(),
  ]);

  return JSON.parse(plaintext.toString("utf8"));
}

async function createCryptoSession() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });

  const clientPublicKey = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64url");

  const sessionResponse = await fetch(
    `${BASE_URL}/api/crypto/session`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ clientPublicKey }),
    },
  );

  const sessionData = await sessionResponse.json();

  if (!sessionResponse.ok || !sessionData.success) {
    throw new Error(
      `Crypto session creation failed: HTTP ${sessionResponse.status}`,
    );
  }

  const serverPublicKey = createPublicKey({
    key: Buffer.from(
      sessionData.data.serverPublicKey,
      "base64url",
    ),
    format: "der",
    type: "spki",
  });

  const sharedSecret = diffieHellman({
    privateKey,
    publicKey: serverPublicKey,
  });

  const key = Buffer.from(
    hkdfSync(
      "sha256",
      sharedSecret,
      Buffer.from(sessionData.data.salt, "base64url"),
      HKDF_INFO,
      32,
    ),
  );

  sharedSecret.fill(0);

  return {
    sessionId: sessionData.data.sessionId,
    key,
  };
}

async function testReplayAttack() {
  let sessionKey;

  try {
    const session = await createCryptoSession();
    sessionKey = session.key;

    console.log("1. Crypto session created successfully.");

    const encryptedPayload = encryptJson(
      {
        message: "Replay attack security test",
      },
      sessionKey,
    );

    const sendSameRequest = () =>
      fetch(`${BASE_URL}/api/ai/chat/encrypted`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-crypto-session-id": session.sessionId,
        },
        body: JSON.stringify(encryptedPayload),
      });

    // First request: should not be rejected as a replay.
    const firstResponse = await sendSameRequest();

    console.log(
      `2. First request HTTP status: ${firstResponse.status}`,
    );

    // Read the response before sending the replay.
    const firstBody = await firstResponse.json();

    if (firstResponse.status === 409) {
      throw new Error(
        "First request was unexpectedly rejected as a replay.",
      );
    }

    // Second request uses the exact same encrypted payload.
    const secondResponse = await sendSameRequest();

    console.log(
      `3. Replay request HTTP status: ${secondResponse.status}`,
    );

    if (secondResponse.status !== 409) {
      const secondBody = await secondResponse.text();

      throw new Error(
        `Expected HTTP 409 for replay, got ${secondResponse.status}. Response: ${secondBody}`,
      );
    }

    console.log("4. Duplicate request rejected: PASS");

    // The response should be encrypted when replay protection works.
    const replayBody = await secondResponse.json();

    try {
      const decryptedReplay = decryptJson(replayBody, sessionKey);

      if (
        decryptedReplay.success !== false ||
        decryptedReplay.message !==
          "Duplicate encrypted request rejected."
      ) {
        throw new Error("Unexpected replay response.");
      }

      console.log("5. Encrypted replay error verified: PASS");
    } catch (error) {
      if (error.message === "Unexpected replay response.") {
        throw error;
      }

      throw new Error(
        "Replay was rejected, but its encrypted error response could not be verified.",
      );
    }

    console.log("6. Replay Attack Test: PASS");
  } finally {
    sessionKey?.fill(0);
  }
}

testReplayAttack().catch((error) => {
  console.error("Replay Attack Test: FAIL");
  console.error(error.message);
  process.exitCode = 1;
});
