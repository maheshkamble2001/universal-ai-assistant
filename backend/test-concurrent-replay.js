
import {
  createCipheriv,
  createDecipheriv,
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

const CONCURRENT_REQUESTS = 10;

function encryptJson(value, key) {
  const iv = randomBytes(12);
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

  const response = await fetch(`${BASE_URL}/api/crypto/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ clientPublicKey }),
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

async function testConcurrentReplay() {
  let sessionKey;

  try {
    const session = await createCryptoSession();
    sessionKey = session.key;

    console.log("1. Crypto session created successfully.");

    const payload = encryptJson(
      {
        message: "Concurrent replay security test",
      },
      sessionKey,
    );

    const sendRequest = async () => {
      const response = await fetch(
        `${BASE_URL}/api/ai/chat/encrypted`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-crypto-session-id": session.sessionId,
          },
          body: JSON.stringify(payload),
        },
      );

      const body = await response.json();

      return {
        status: response.status,
        body,
      };
    };

    console.log(
      `2. Sending ${CONCURRENT_REQUESTS} identical requests concurrently...`,
    );

    const results = await Promise.all(
      Array.from(
        { length: CONCURRENT_REQUESTS },
        () => sendRequest(),
      ),
    );

    const statusCounts = {};

    for (const result of results) {
      statusCounts[result.status] =
        (statusCounts[result.status] || 0) + 1;
    }

    console.log("3. HTTP status counts:", statusCounts);

    const successfulFirstRequests = results.filter(
      (result) => result.status !== 409,
    ).length;

    const rejectedReplays = results.filter(
      (result) => result.status === 409,
    ).length;

    if (successfulFirstRequests !== 1) {
      throw new Error(
        `Expected exactly 1 non-replay response, got ${successfulFirstRequests}.`,
      );
    }

    if (rejectedReplays !== CONCURRENT_REQUESTS - 1) {
      throw new Error(
        `Expected ${CONCURRENT_REQUESTS - 1} replay rejections, got ${rejectedReplays}.`,
      );
    }

    const replayResult = results.find(
      (result) => result.status === 409,
    );

    const replayMessage = decryptJson(
      replayResult.body,
      sessionKey,
    );

    if (
      replayMessage.success !== false ||
      replayMessage.message !==
        "Duplicate encrypted request rejected."
    ) {
      throw new Error(
        "Replay rejection response verification failed.",
      );
    }

    console.log("4. Exactly one request processed: PASS");
    console.log("5. Duplicate requests rejected: PASS");
    console.log("6. Encrypted replay error verified: PASS");
    console.log("7. Concurrent Replay Test: PASS");
  } finally {
    sessionKey?.fill(0);
  }
}

testConcurrentReplay().catch((error) => {
  console.error("Concurrent Replay Test: FAIL");
  console.error(error.message);
  process.exitCode = 1;
});
