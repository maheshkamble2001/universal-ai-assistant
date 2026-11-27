import pg from "pg";

const { Pool } = pg;

function normalizeConnectionString(connectionString) {
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    throw Object.assign(new Error("SUPABASE_DATABASE_URL is not configured."), {
      code: "SUPABASE_NOT_CONFIGURED",
    });
  }

  let parsed;
  try {
    parsed = new URL(connectionString.trim());
  } catch {
    throw Object.assign(new Error("SUPABASE_DATABASE_URL is not a valid URL."), {
      code: "SUPABASE_INVALID_URL",
    });
  }

  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw Object.assign(new Error("Supabase connection URL must use PostgreSQL."), {
      code: "SUPABASE_INVALID_PROTOCOL",
    });
  }

  // Supabase PostgreSQL endpoints require TLS. Preserve an explicit provider
  // setting, and default to require when the URI does not specify one.
  if (!parsed.searchParams.has("sslmode")) {
    parsed.searchParams.set("sslmode", "require");
  }

  return parsed.toString();
}

/**
 * Read-only connectivity adapter for Supabase PostgreSQL.
 * It does not create schemas, run migrations, or move application data.
 */
export function createSupabasePostgresAdapter({
  connectionString = process.env.SUPABASE_DATABASE_URL,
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
        throw Object.assign(new Error("Supabase adapter is closed."), {
          code: "SUPABASE_ADAPTER_CLOSED",
        });
      }
      return pool.query(sql, values);
    },

    async healthCheck() {
      const startedAt = Date.now();
      try {
        const result = await this.query(
          "SELECT current_database() AS database_name, version() AS server_version",
        );
        return {
          provider: "supabase-postgres",
          status: "CONNECTED",
          latencyMs: Date.now() - startedAt,
          database: result.rows?.[0]?.database_name || null,
          serverVersion: String(result.rows?.[0]?.server_version || "").split(" ")[0] || null,
          checkedAt: new Date().toISOString(),
        };
      } catch (error) {
        return {
          provider: "supabase-postgres",
          status: "NOT_REACHABLE",
          latencyMs: Date.now() - startedAt,
          errorCode: error?.code || "SUPABASE_CONNECTION_FAILED",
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

export default createSupabasePostgresAdapter;
