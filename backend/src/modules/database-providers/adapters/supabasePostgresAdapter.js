import { withPoolTransaction } from "./postgresTransaction.js";
import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import pg from "pg";

const { Pool } = pg;

function buildConnectionConfig(connectionString, caCertPath) {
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

  if (typeof caCertPath === "string" && caCertPath.trim()) {
    const certPath = isAbsolute(caCertPath)
      ? caCertPath
      : resolve(process.cwd(), caCertPath);
    let ca;
    try {
      ca = readFileSync(certPath, "utf8");
    } catch {
      throw Object.assign(new Error("Supabase CA certificate file could not be read."), {
        code: "SUPABASE_CA_CERT_UNREADABLE",
      });
    }

    if (!ca.includes("-----BEGIN CERTIFICATE-----")) {
      throw Object.assign(new Error("Supabase CA certificate file is not a valid PEM certificate."), {
        code: "SUPABASE_CA_CERT_INVALID",
      });
    }

    // Remove sslmode because node-postgres connection-string SSL options can
    // override the explicit CA configuration supplied through the ssl object.
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslrootcert");
    parsed.searchParams.delete("sslcert");
    parsed.searchParams.delete("sslkey");

    return {
      connectionString: parsed.toString(),
      ssl: { rejectUnauthorized: true, ca },
    };
  }

  // Preserve an explicit provider SSL mode; otherwise require TLS.
  if (!parsed.searchParams.has("sslmode")) {
    parsed.searchParams.set("sslmode", "require");
  }

  return { connectionString: parsed.toString() };
}

/**
 * Read-only connectivity adapter for Supabase PostgreSQL.
 * It does not create schemas, run migrations, or move application data.
 */
export function createSupabasePostgresAdapter({
  connectionString = process.env.SUPABASE_DATABASE_URL,
  caCertPath = process.env.SUPABASE_CA_CERT_PATH || "./certs/supabase-ca.crt",
  poolOptions = {},
  poolFactory = (options) => new Pool(options),
} = {}) {
  const connectionConfig = buildConnectionConfig(connectionString, caCertPath);
  const pool = poolFactory({
    ...connectionConfig,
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
