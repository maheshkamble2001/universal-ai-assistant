
import {
  createPublicKey,
  generateKeyPairSync,
  diffieHellman,
  hkdfSync,
} from "node:crypto";

import {
  encryptJson,
  decryptJson,
} from "./src/utils/crypto.js";

const BASE_URL = "http://localhost:5000/api/crypto";
const HKDF_INFO = Buffer.from(
  "universal-ai-assistant:v1",
  "utf8",
);

async function testCrypto() {
  let sharedSecret;
  let sessionKey;

  try {
    // 1. Generate a temporary client key pair.
    const { publicKey, privateKey } = generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });

    const clientPublicKey = publicKey
      .export({ format: "der", type: "spki" })
      .toString("base64url");

    // 2. Create an encrypted session.
    const sessionResponse = await fetch(`${BASE_URL}/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientPublicKey }),
    });

    const sessionResult = await sessionResponse.json();

    if (!sessionResponse.ok || !sessionResult.success) {
      throw new Error(
        `Session creation failed: ${JSON.stringify(sessionResult)}`,
      );
    }

    console.log("1. Crypto session created successfully.");

    const { sessionId, serverPublicKey, salt } = sessionResult.data;

    // 3. Derive the same shared key on the client.
    const serverKey = createPublicKey({
      key: Buffer.from(serverPublicKey, "base64url"),
      format: "der",
      type: "spki",
    });

    sharedSecret = diffieHellman({
      privateKey,
      publicKey: serverKey,
    });

    sessionKey = Buffer.from(
      hkdfSync(
        "sha256",
        sharedSecret,
        Buffer.from(salt, "base64url"),
        HKDF_INFO,
        32,
      ),
    );

    sharedSecret.fill(0);
    sharedSecret = undefined;

    // 4. Encrypt a test message.
    const originalMessage = {
      message: "Hello Universal AI Assistant",
      test: true,
    };

    const encryptedPayload = encryptJson(
      originalMessage,
      sessionKey,
    );

    // 5. Verify normal encrypted communication.
    const echoResponse = await fetch(`${BASE_URL}/echo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-crypto-session-id": sessionId,
      },
      body: JSON.stringify(encryptedPayload),
    });

    const encryptedResult = await echoResponse.json();

    if (!echoResponse.ok) {
      throw new Error(
        `Encrypted echo failed: ${JSON.stringify(encryptedResult)}`,
      );
    }

    const decryptedResult = decryptJson(
      encryptedResult,
      sessionKey,
    );

    if (
      JSON.stringify(decryptedResult.receivedData) !==
      JSON.stringify(originalMessage)
    ) {
      throw new Error("Message verification failed.");
    }

    console.log("2. Encrypted communication successful.");
    console.log("3. Message verification passed.");

    // 6. Tamper with the ciphertext without updating its GCM tag.
    const tamperedCiphertext =
      (encryptedPayload.ciphertext[0] === "A" ? "B" : "A") +
      encryptedPayload.ciphertext.slice(1);

    const tamperedPayload = {
      ...encryptedPayload,
      ciphertext: tamperedCiphertext,
    };

    // 7. The server should reject the tampered payload.
    const tamperedResponse = await fetch(`${BASE_URL}/echo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-crypto-session-id": sessionId,
      },
      body: JSON.stringify(tamperedPayload),
    });

    const tamperedResult = await tamperedResponse.json();

    if (tamperedResponse.status === 400) {
      console.log("4. Tampered payload rejected successfully.");
      console.log("5. Tampered Payload Test: PASS");
    } else {
      throw new Error(
        `Tampered payload test failed. Expected HTTP 400, received ${tamperedResponse.status}. Response: ${JSON.stringify(tamperedResult)}`,
      );
    }
  } finally {
    sharedSecret?.fill(0);
    sessionKey?.fill(0);
  }
}

testCrypto().catch((error) => {
  console.error("Crypto test failed:", error.message);
  process.exitCode = 1;
});
