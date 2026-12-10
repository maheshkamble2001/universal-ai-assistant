import { withPoolTransaction } from "./postgresTransaction.js";
import pg from "pg";

const { Pool } = pg;

function normalizeConnectionString(connectionString) {
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    throw Object.assign(new Error("NEON_DATABASE_URL is not configured."), {
      code: "NEON_NOT_CONFIGURED",
    });
  }

  let parsed;
  try {
    parsed = new URL(connectionString.trim());
  } catch {
    throw Object.assign(new Error("NEON_DATABASE_URL is not a valid URL."), {
      code: "NEON_INVALID_URL",
    });
  }

  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw Object.assign(new Error("Neon connection URL must use PostgreSQL."), {
      code: "NEON_INVALID_PROTOCOL",
    });
  }

  // Neon requires TLS. Explicit verify-full also avoids pg's legacy sslmode
  // alias warning while preserving hostname and certificate verification.
  if (!parsed.searchParams.has("sslmode")) {
    parsed.searchParams.set("sslmode", "verify-full");
  }

  return parsed.toString();
}

/**
 * Creates an isolated Neon PostgreSQL adapter.
 *
 * This adapter is intentionally not wired into the application's existing
 * SQLite repositories. It provides an explicit connection boundary for
 * future provider-aware services without changing current data ownership.
 */
export function createNeonPostgresAdapter({
  connectionString = process.env.NEON_DATABASE_URL,
  poolOptions = {},
  poolFactory = (options) => new Pool(options),
} = {}) {
  const normalizedConnectionString = normalizeConnectionString(connectionString);

  const pool = poolFactory({
    connectionString: normalizedConnectionString,
    application_name: "universal-ai-assistant",
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    ...poolOptions,
  });

  let closed = false;

  return {
    async query(text, values = []) {
      if (closed) {
        throw Object.assign(new Error("Neon adapter is closed."), {
          code: "NEON_ADAPTER_CLOSED",
        });
      }
      return pool.query(text, values);
    },

    async withTransaction(callback) {
      if (closed) throw new Error("Database adapter is closed.");
      return withPoolTransaction(pool, callback);
    },

    async healthCheck() {
      const startedAt = Date.now();
      try {
        const result = await this.query(
          "SELECT current_database() AS database_name, version() AS server_version",
        );
        return {
          provider: "neon",
          status: "CONNECTED",
          latencyMs: Date.now() - startedAt,
          database: result.rows?.[0]?.database_name || null,
          serverVersion: String(result.rows?.[0]?.server_version || "").split(" ")[0] || null,
          checkedAt: new Date().toISOString(),
        };
      } catch (error) {
        return {
          provider: "neon",
          status: "NOT_REACHABLE",
          latencyMs: Date.now() - startedAt,
          errorCode: error?.code || "NEON_CONNECTION_FAILED",
          checkedAt: new Date().toISOString(),
        };
      }
    },

    async close() {
      if (closed) return;
      closed = true;
      await pool.end();
    },
  };
}

export default createNeonPostgresAdapter;
