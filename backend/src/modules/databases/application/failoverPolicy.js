const CONNECTION_FAILURE_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  "SequelizeConnectionError",
  "SequelizeConnectionRefusedError",
  "SequelizeHostNotFoundError",
  "SequelizeHostNotReachableError",
]);

function getErrorCode(error) {
  return error?.original?.code
    || error?.parent?.code
    || error?.code
    || error?.name
    || null;
}

/**
 * Failover is explicit, not a blanket catch-and-retry.
 *
 * Reads require a healthy, sufficiently fresh SQLite replica. Writes require
 * an idempotency key and a durable outbox so they cannot be silently lost or
 * applied twice when the remote database recovers.
 */
export function shouldUseSqliteFallback({
  error,
  operation = "read",
  fallbackEnabled = false,
  sqliteHealthy = false,
  replicaFresh = false,
  idempotencyKey = null,
  durableOutboxEnabled = false,
} = {}) {
  if (!fallbackEnabled || !sqliteHealthy || !replicaFresh) return false;
  if (!CONNECTION_FAILURE_CODES.has(getErrorCode(error))) return false;

  if (operation === "read") return true;
  if (operation === "write") {
    return Boolean(idempotencyKey && durableOutboxEnabled);
  }
  return false;
}
