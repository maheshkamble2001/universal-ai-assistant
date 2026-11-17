import { createHash } from "node:crypto";

const REPLAY_WINDOW_MS = 5 * 60 * 1000;
const MAX_REPLAY_ENTRIES = 10000;

const processedEncryptedRequests = new Map();

export function isReplayRequest(sessionId, encryptedPayload) {
  const now = Date.now();

  // Remove expired replay records.
  for (const [key, expiresAt] of processedEncryptedRequests) {
    if (expiresAt <= now) {
      processedEncryptedRequests.delete(key);
    }
  }

  // Fingerprint the encrypted envelope.
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        version: encryptedPayload?.version,
        iv: encryptedPayload?.iv,
        ciphertext: encryptedPayload?.ciphertext,
        tag: encryptedPayload?.tag,
      }),
    )
    .digest("hex");

  const replayKey = `${sessionId}:${fingerprint}`;

  if (processedEncryptedRequests.has(replayKey)) {
    return true;
  }

  // Limit memory usage.
  while (processedEncryptedRequests.size >= MAX_REPLAY_ENTRIES) {
    const oldestKey = processedEncryptedRequests.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    processedEncryptedRequests.delete(oldestKey);
  }

  processedEncryptedRequests.set(replayKey, now + REPLAY_WINDOW_MS);

  return false;
}
