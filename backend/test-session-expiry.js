
import {
  createCryptoSession,
  getCryptoSessionKey,
  deleteCryptoSession,
} from "./src/services/cryptoSessionStore.js";

const TEST_TTL_MS = 1000;

async function testSessionExpiry() {
  const originalKey = Buffer.alloc(32, 7);
  let sessionId;

  try {
    // Create a test session with a 1-second TTL.
    const session = createCryptoSession(
      originalKey,
      TEST_TTL_MS
    );

    sessionId = session.sessionId;

    console.log("1. Crypto session created.");

    // Verify that the session is initially active.
    const activeKey = getCryptoSessionKey(sessionId);

    if (!activeKey || !activeKey.equals(originalKey)) {
      throw new Error("Active session key verification failed.");
    }

    console.log("2. Active session test: PASS");

    // Wait until the test session expires.
    const waitMs = Math.max(
      0,
      session.expiresAt - Date.now() + 100
    );

    console.log(
      `3. Waiting ${Math.ceil(waitMs / 1000)} seconds for expiry...`
    );

    await new Promise((resolve) => setTimeout(resolve, waitMs));

    // An expired session must not return a key.
    const expiredKey = getCryptoSessionKey(sessionId);

    if (expiredKey !== null) {
      throw new Error("Expired session was still accepted.");
    }

    console.log("4. Expired session rejected: PASS");
    console.log("5. Session Expiry Test: PASS");
  } finally {
    if (sessionId) {
      deleteCryptoSession(sessionId);
    }

    originalKey.fill(0);
  }
}

testSessionExpiry().catch((error) => {
  console.error("Session expiry test failed:", error.message);
  process.exitCode = 1;
});
