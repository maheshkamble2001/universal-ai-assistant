import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { Sequelize } from "sequelize";

const DATABASE_CONFIG = Object.freeze({
  neon: {
    envKey: "NEON_DATABASE_URL",
    label: "Neon PostgreSQL",
    sslMode: "verify-full",
  },
  prisma: {
    envKey: "PRISMA_DATABASE_URL",
    label: "Prisma PostgreSQL",
    sslMode: "require",
  },
  supabase: {
    envKey: "SUPABASE_DATABASE_URL",
    label: "Supabase PostgreSQL",
    sslMode: "require",
  },
});

const connections = new Map();

function getConnectionUrl(key, config) {
  const rawUrl = process.env[config.envKey]?.trim();
  if (!rawUrl) {
    throw Object.assign(
      new Error(`${config.envKey} is not configured for ${config.label}.`),
      { code: "DATABASE_NOT_CONFIGURED", database: key, envKey: config.envKey },
    );
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw Object.assign(
      new Error(`${config.envKey} must be a valid PostgreSQL connection URL.`),
      { code: "DATABASE_URL_INVALID", database: key },
    );
  }

  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw Object.assign(
      new Error(`${config.envKey} must use the PostgreSQL protocol.`),
      { code: "DATABASE_URL_INVALID_PROTOCOL", database: key },
    );
  }

  // Explicit provider SSL modes take precedence. Otherwise apply a secure default.
  if (!parsed.searchParams.has("sslmode")) {
    parsed.searchParams.set("sslmode", config.sslMode);
  }

  return parsed.toString();
}

function getSupabaseSslOptions() {
  const caPath = process.env.SUPABASE_CA_CERT_PATH?.trim();
  if (!caPath) return undefined;

  const absolutePath = isAbsolute(caPath) ? caPath : resolve(process.cwd(), caPath);
  let ca;
  try {
    ca = readFileSync(absolutePath, "utf8");
  } catch {
    throw Object.assign(
      new Error("Supabase CA certificate could not be read."),
      { code: "SUPABASE_CA_CERT_UNREADABLE" },
    );
  }

  if (!ca.includes("-----BEGIN CERTIFICATE-----")) {
    throw Object.assign(
      new Error("Supabase CA certificate is not a valid PEM certificate."),
      { code: "SUPABASE_CA_CERT_INVALID" },
    );
  }

  return { require: true, rejectUnauthorized: true, ca };
}

/**
 * Returns one cached Sequelize instance for the requested application database.
 *
 * This is deliberately lazy: an unconfigured external database does not prevent
 * the existing SQLite-backed application from starting. No connection or
 * schema change occurs until a caller explicitly authenticates or queries it.
 */
export function getDatabaseConnection(databaseKey) {
  const key = String(databaseKey || "").trim().toLowerCase();
  const config = DATABASE_CONFIG[key];

  if (!config) {
    throw Object.assign(
      new Error(`Unknown application database: ${key || "(empty)"}.`),
      { code: "UNKNOWN_DATABASE", database: key },
    );
  }

  if (connections.has(key)) return connections.get(key);

  const url = getConnectionUrl(key, config);
  const options = {
    dialect: "postgres",
    logging: false,
    pool: {
      max: 5,
      min: 0,
      acquire: 15_000,
      idle: 10_000,
      evict: 1_000,
    },
    retry: { max: 0 },
    define: {
      freezeTableName: true,
      timestamps: false,
    },
  };

  // If a Supabase CA certificate is supplied, use strict certificate
  // verification. Remove URL SSL parameters because pg's URL parser can
  // otherwise override the explicit CA configuration.
  if (key === "supabase" && process.env.SUPABASE_CA_CERT_PATH?.trim()) {
    const parsed = new URL(url);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslrootcert");
    parsed.searchParams.delete("sslcert");
    parsed.searchParams.delete("sslkey");
    options.dialectOptions = { ssl: getSupabaseSslOptions() };
    const sequelize = new Sequelize(parsed.toString(), options);
    connections.set(key, sequelize);
    return sequelize;
  }

  const sequelize = new Sequelize(url, options);
  connections.set(key, sequelize);
  return sequelize;
}

export async function authenticateDatabaseConnection(databaseKey) {
  const sequelize = getDatabaseConnection(databaseKey);
  await sequelize.authenticate();
  return {
    database: databaseKey,
    status: "CONNECTED",
    checkedAt: new Date().toISOString(),
  };
}

export async function authenticateConfiguredDatabases() {
  const results = {};
  for (const [key, config] of Object.entries(DATABASE_CONFIG)) {
    if (!process.env[config.envKey]?.trim()) {
      results[key] = { status: "NOT_CONFIGURED" };
      continue;
    }

    try {
      results[key] = await authenticateDatabaseConnection(key);
    } catch (error) {
      results[key] = {
        status: "NOT_REACHABLE",
        errorCode: error?.original?.code || error?.parent?.code || error?.code || "DATABASE_CONNECTION_FAILED",
        checkedAt: new Date().toISOString(),
      };
    }
  }
  return results;
}

export async function closeDatabaseConnections() {
  const entries = [...connections.entries()];
  connections.clear();
  await Promise.all(entries.map(async ([, sequelize]) => {
    await sequelize.close();
  }));
}

export const APPLICATION_DATABASES = Object.freeze(
  Object.fromEntries(
    Object.entries(DATABASE_CONFIG).map(([key, config]) => [
      key,
      Object.freeze({ label: config.label, envKey: config.envKey }),
    ]),
  ),
);

export default getDatabaseConnection;
