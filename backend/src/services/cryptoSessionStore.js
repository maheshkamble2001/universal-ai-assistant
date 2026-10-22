
import { randomBytes } from "node:crypto";

const SESSION_TTL_MS = 10 * 60 * 1000;
const MAX_SESSIONS = 500;

const sessions = new Map();

function cleanupExpiredSessions() {
  const now = Date.now();

  for (const [sessionId, session] of sessions) {
    if (session.expiresAt <= now) {
      sessions.delete(sessionId);
    }
  }
}

export function createCryptoSession(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new TypeError("Session key must be a 32-byte Buffer.");
  }

  cleanupExpiredSessions();

  if (sessions.size >= MAX_SESSIONS) {
    throw new Error("Maximum active crypto sessions reached.");
  }

  const sessionId = randomBytes(32).toString("base64url");

  sessions.set(sessionId, {
    key: Buffer.from(key),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  return {
    sessionId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
}

export function getCryptoSessionKey(sessionId) {
  if (
    typeof sessionId !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(sessionId)
  ) {
    return null;
  }

  const session = sessions.get(sessionId);

  if (!session) {
    return null;
  }

  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }

  return session.key;
}

export function deleteCryptoSession(sessionId) {
  const session = sessions.get(sessionId);

  if (!session) {
    return false;
  }

  session.key.fill(0);
  sessions.delete(sessionId);

  return true;
}

export function getCryptoSessionCount() {
  cleanupExpiredSessions();
  return sessions.size;
}
