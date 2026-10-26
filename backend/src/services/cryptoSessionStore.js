
import { randomUUID } from "node:crypto";

const SESSION_TTL_MS = 5 * 60 * 1000;
const MAX_SESSION_TTL_MS = SESSION_TTL_MS;
const MAX_CRYPTO_SESSIONS = 5000;

const sessions = new Map();

function removeExpiredSessions() {
  const now = Date.now();

  for (const [sessionId, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      session.key.fill(0);
      sessions.delete(sessionId);
    }
  }
}

export function createCryptoSession(
  sessionKey,
  ttlMs = SESSION_TTL_MS,
) {
  if (!Buffer.isBuffer(sessionKey) || sessionKey.length !== 32) {
    throw new Error("Session key must be a 32-byte Buffer.");
  }

  if (
    !Number.isFinite(ttlMs) ||
    ttlMs <= 0 ||
    ttlMs > MAX_SESSION_TTL_MS
  ) {
    throw new Error("Session TTL must be between 1 ms and 5 minutes.");
  }

  removeExpiredSessions();

  if (sessions.size >= MAX_CRYPTO_SESSIONS) {
    throw new Error("Maximum number of crypto sessions reached.");
  }

  const sessionId = randomUUID();
  const expiresAt = Date.now() + ttlMs;

  sessions.set(sessionId, {
    key: Buffer.from(sessionKey),
    expiresAt,
  });

  return {
    sessionId,
    expiresAt,
  };
}

export function getCryptoSessionKey(sessionId) {
  if (typeof sessionId !== "string" || !sessionId) {
    return null;
  }

  removeExpiredSessions();

  const session = sessions.get(sessionId);

  if (!session || session.expiresAt <= Date.now()) {
    return null;
  }

  // Return a copy so callers cannot mutate the stored key.
  return Buffer.from(session.key);
}

export function deleteCryptoSession(sessionId) {
  if (typeof sessionId !== "string" || !sessionId) {
    return false;
  }

  const session = sessions.get(sessionId);

  if (!session) {
    return false;
  }

  session.key.fill(0);
  sessions.delete(sessionId);

  return true;
}
