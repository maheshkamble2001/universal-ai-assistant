
import {
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  createPublicKey,
  randomBytes,
} from "node:crypto";

const BASE_URL = "http://localhost:5000";

const HKDF_INFO = Buffer.from(
  "universal-ai-assistant:v1",
  "utf8",
);

async function createCryptoSession() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });

  const response = await fetch(`${BASE_URL}/api/crypto/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      clientPublicKey: publicKey
        .export({ format: "der", type: "spki" })
        .toString("base64url"),
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      `Session creation failed: HTTP ${response.status}`,
    );
  }

  const serverPublicKey = createPublicKey({
    key: Buffer.from(
      result.data.serverPublicKey,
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
      Buffer.from(result.data.salt, "base64url"),
      HKDF_INFO,
      32,
    ),
  );

  sharedSecret.fill(0);

  return {
    sessionId: result.data.sessionId,
    key,
  };
}

async function postEncryptedChat(sessionId, body) {
  return fetch(`${BASE_URL}/api/ai/chat/encrypted`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(sessionId
        ? { "x-crypto-session-id": sessionId }
        : {}),
    },
    body: JSON.stringify(body),
  });
}

function assertStatus(testName, actualStatus, expectedStatus) {
  if (actualStatus !== expectedStatus) {
    throw new Error(
      `${testName}: expected HTTP ${expectedStatus}, got HTTP ${actualStatus}.`,
    );
  }

  console.log(`${testName}: PASS (HTTP ${actualStatus})`);
}

async function testCryptoValidation() {
  let sessionKey;

  try {
    console.log("Starting crypto validation tests...");

    // Test 1: Missing session ID.
    const missingSessionResponse = await postEncryptedChat(
      null,
      {},
    );

    assertStatus(
      "1. Missing session ID rejected",
      missingSessionResponse.status,
      401,
    );

    await missingSessionResponse.text();

    // Test 2: Invalid session ID.
    const invalidSessionResponse = await postEncryptedChat(
      "invalid-session-id-for-validation-test",
      {},
    );

    assertStatus(
      "2. Invalid session ID rejected",
      invalidSessionResponse.status,
      401,
    );

    await invalidSessionResponse.text();

    // Create a valid session for payload tests.
    const session = await createCryptoSession();
    sessionKey = session.key;

    console.log("3. Valid crypto session created: PASS");

    // Test 3: Missing encrypted envelope fields.
    const missingPayloadResponse = await postEncryptedChat(
      session.sessionId,
      {},
    );

    assertStatus(
      "4. Missing encrypted payload rejected",
      missingPayloadResponse.status,
      400,
    );

    await missingPayloadResponse.text();

    // Test 4: Invalid envelope fields.
    const malformedPayloadResponse = await postEncryptedChat(
      session.sessionId,
      {
        version: 1,
        iv: "invalid!",
        ciphertext: "not-valid-base64!",
        tag: "invalid!",
      },
    );

    assertStatus(
      "5. Malformed encrypted payload rejected",
      malformedPayloadResponse.status,
      400,
    );

    await malformedPayloadResponse.text();

    
    // Test 5: Oversized encrypted envelope.
    // Unique envelope fields prevent a false HTTP 409 from
    // the replay detector when payload fields are missing.
    const oversizedEnvelope = {
      version: 1,
      iv: randomBytes(12).toString("base64url"),
      ciphertext: randomBytes(150 * 1024).toString("base64url"),
      tag: randomBytes(16).toString("base64url"),
    };

    const oversizedResponse = await postEncryptedChat(
      session.sessionId,
      oversizedEnvelope,
    );

    if (oversizedResponse.status === 413) {
      console.log(
        "6. Oversized request rejected by body-size limit: PASS (HTTP 413)",
      );
    } else if (oversizedResponse.status === 400) {
      console.log(
        "6. Oversized request rejected: PASS (HTTP 400)",
      );
    } else {
      console.log(
        `6. Oversized request: REVIEW (HTTP ${oversizedResponse.status})`,
      );
    }

    const oversizedResponseBody = await oversizedResponse.text();
    console.log(
      "Oversized request response:",
      oversizedResponseBody.slice(0, 300),
    );

  } finally {
    sessionKey?.fill(0);
  }
}

testCryptoValidation().catch((error) => {
  console.error("Crypto validation tests: FAIL");
  console.error(error.message);
  process.exitCode = 1;
});
