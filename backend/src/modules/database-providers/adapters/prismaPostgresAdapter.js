import { withPoolTransaction } from "./postgresTransaction.js";
import pg from "pg";

const { Pool } = pg;

function normalizeConnectionString(connectionString) {
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    throw Object.assign(new Error("PRISMA_DATABASE_URL is not configured."), {
      code: "PRISMA_NOT_CONFIGURED",
    });
  }

  let parsed;
  try {
    parsed = new URL(connectionString.trim());
  } catch {
    throw Object.assign(new Error("PRISMA_DATABASE_URL is not a valid URL."), {
      code: "PRISMA_INVALID_URL",
    });
  }

  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw Object.assign(new Error("Prisma Postgres URL must use PostgreSQL."), {
      code: "PRISMA_INVALID_PROTOCOL",
    });
  }

  // Keep provider-supplied SSL settings. Require TLS only when no mode is given.
  if (!parsed.searchParams.has("sslmode")) {
    parsed.searchParams.set("sslmode", "require");
  }

  return parsed.toString();
}

/**
 * Prisma Postgres exposes a standard PostgreSQL connection endpoint.
 * This adapter only verifies connectivity; it does not create tables,
 * migrate schemas, or move application data.
 */
export function createPrismaPostgresAdapter({
  connectionString = process.env.PRISMA_DATABASE_URL,
  poolOptions = {},
  poolFactory = (options) => new Pool(options),
} = {}) {
  const pool = poolFactory({
    connectionString: normalizeConnectionString(connectionString),
    application_name: "universal-ai-assistant",
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    ...poolOptions,
  });

  let closed = false;

  return {
    async query(sql, values = []) {
      if (closed) {
        throw Object.assign(new Error("Prisma Postgres adapter is closed."), {
          code: "PRISMA_ADAPTER_CLOSED",
        });
      }
      return pool.query(sql, values);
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
          provider: "prisma-postgres",
          status: "CONNECTED",
          latencyMs: Date.now() - startedAt,
          database: result.rows?.[0]?.database_name || null,
          serverVersion: String(result.rows?.[0]?.server_version || "").split(" ")[0] || null,
          checkedAt: new Date().toISOString(),
        };
      } catch (error) {
        return {
          provider: "prisma-postgres",
          status: "NOT_REACHABLE",
          latencyMs: Date.now() - startedAt,
          errorCode: error?.code || "PRISMA_CONNECTION_FAILED",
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

export default createPrismaPostgresAdapter;
