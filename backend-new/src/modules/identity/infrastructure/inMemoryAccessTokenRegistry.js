/**
 * Holds short-lived bearer tokens only in process memory for authenticated
 * background integrations. Tokens are never persisted to SQLite or logs.
 */
export function createInMemoryAccessTokenRegistry({ now = () => Date.now() } = {}) {
  const sessions = new Map();

  function set({ userId, sessionId, accessToken, expiresAt } = {}) {
    const id = Number(userId);
    if (!Number.isSafeInteger(id) || id <= 0) throw new TypeError("A valid userId is required.");
    if (typeof sessionId !== "string" || !sessionId.trim()) throw new TypeError("A sessionId is required.");
    if (typeof accessToken !== "string" || !accessToken.trim()) throw new TypeError("An access token is required.");
    const expiry = typeof expiresAt === "number" ? expiresAt : Date.parse(expiresAt);
    if (!Number.isFinite(expiry) || expiry <= now()) throw new TypeError("A future token expiry is required.");
    sessions.set(sessionId, { userId: id, accessToken, expiresAt: expiry });
    return true;
  }

  function getAccessToken({ userId } = {}) {
    const id = Number(userId);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    let selected = null;
    for (const [sessionId, entry] of sessions) {
      if (entry.expiresAt <= now()) {
        sessions.delete(sessionId);
        continue;
      }
      if (entry.userId === id && (!selected || entry.expiresAt > selected.expiresAt)) selected = entry;
    }
    return selected?.accessToken || null;
  }

  function getAuthenticatedUserIds() {
    const users = new Set();
    for (const [sessionId, entry] of sessions) {
      if (entry.expiresAt <= now()) {
        sessions.delete(sessionId);
        continue;
      }
      users.add(entry.userId);
    }
    return [...users];
  }

  function revokeSession(sessionId) {
    return sessions.delete(sessionId);
  }

  function revokeOtherSessions(userId, currentSessionId) {
    const id = Number(userId);
    let removed = 0;
    for (const [sessionId, entry] of sessions) {
      if (entry.userId === id && sessionId !== currentSessionId) {
        sessions.delete(sessionId);
        removed += 1;
      }
    }
    return removed;
  }

  function clear() {
    sessions.clear();
  }

  return Object.freeze({ set, getAccessToken, getAuthenticatedUserIds, revokeSession, revokeOtherSessions, clear });
}
