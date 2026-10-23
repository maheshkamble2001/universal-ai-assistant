
import {
  generateKeyPairSync,
  createPublicKey,
  diffieHellman,
  hkdfSync,
} from "node:crypto";

import {
  encryptJson,
  decryptJson,
} from "../src/utils/crypto.js";

const BASE_URL = "http://localhost:5000";

const HKDF_INFO = Buffer.from(
  "universal-ai-assistant:v1",
  "utf8"
);

async function main() {
  // Generate a fresh client key pair.
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });

  const clientPublicKey = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64url");

  // Create a server session.
  const sessionResponse = await fetch(
    `${BASE_URL}/api/crypto/session`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientPublicKey }),
    }
  );

  const sessionResult = await sessionResponse.json();

  if (!sessionResponse.ok || !sessionResult.success) {
    throw new Error(
      `Session creation failed: ${JSON.stringify(sessionResult)}`
    );
  }

  const {
    sessionId,
    serverPublicKey,
    salt,
  } = sessionResult.data;

  // Derive the same shared key on the client.
  const serverKey = createPublicKey({
    key: Buffer.from(serverPublicKey, "base64url"),
    format: "der",
    type: "spki",
  });

  const sharedSecret = diffieHellman({
    privateKey,
    publicKey: serverKey,
  });

  let sessionKey;

  try {
    sessionKey = Buffer.from(
      hkdfSync(
        "sha256",
        sharedSecret,
        Buffer.from(salt, "base64url"),
        HKDF_INFO,
        32
      )
    );
  } finally {
    sharedSecret.fill(0);
  }

  try {
    const originalData = {
      message: "Hello from the Universal AI Assistant client",
      test: true,
    };

    // Encrypt the request.
    const encryptedRequest = encryptJson(
      originalData,
      sessionKey
    );

    const echoResponse = await fetch(
      `${BASE_URL}/api/crypto/echo`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-crypto-session-id": sessionId,
        },
        body: JSON.stringify(encryptedRequest),
      }
    );

    const responseBody = await echoResponse.json();

    if (!echoResponse.ok) {
      throw new Error(
        `Echo failed: ${JSON.stringify(responseBody)}`
      );
    }

    // Decrypt and verify the response.
    const decryptedResponse = decryptJson(
      responseBody,
      sessionKey
    );

    console.log("Session created:", true);
    console.log("Encrypted request/response:", true);
    console.log("Decrypted response:", decryptedResponse);

    if (
      JSON.stringify(decryptedResponse.receivedData) !==
      JSON.stringify(originalData)
    ) {
      throw new Error("Round-trip data verification failed.");
    }

    console.log("ROUND-TRIP TEST PASSED");
  } finally {
    sessionKey.fill(0);
  }
}

main().catch((error) => {
  console.error("Crypto test failed:", error.message);
  process.exitCode = 1;
});
