import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { Sequelize } from "sequelize";

const DATABASE_CONFIG = Object.freeze({
  neon: {
    envKey: "NEON_DATABASE_URL",
    label: "Neon PostgreSQL",
    sslMode: "verify-full",
    caEnvKey: "NEON_CA_CERT_PATH",
  },
  prisma: {
    envKey: "PRISMA_DATABASE_URL",
    label: "Prisma PostgreSQL",
    sslMode: "require",
    caEnvKey: "PRISMA_CA_CERT_PATH",
  },
  supabase: {
    envKey: "SUPABASE_DATABASE_URL",
    label: "Supabase PostgreSQL",
    sslMode: "require",
    caEnvKey: "SUPABASE_CA_CERT_PATH",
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

function getDatabaseSslOptions(key, config) {
  const caPath = process.env[config.caEnvKey]?.trim();
  if (!caPath) return undefined;

  const absolutePath = isAbsolute(caPath) ? caPath : resolve(process.cwd(), caPath);
  let ca;
  try {
    ca = readFileSync(absolutePath, "utf8");
  } catch {
    throw Object.assign(
      new Error(`${config.caEnvKey} certificate file could not be read.`),
      { code: "DATABASE_CA_CERT_UNREADABLE", database: key, envKey: config.caEnvKey },
    );
  }

  if (!ca.includes("-----BEGIN CERTIFICATE-----")) {
    throw Object.assign(
      new Error(`${config.caEnvKey} must point to a PEM-encoded CA certificate.`),
      { code: "DATABASE_CA_CERT_INVALID", database: key, envKey: config.caEnvKey },
    );
  }

  // Keep certificate and hostname verification enabled. The supplied CA must
  // be the trusted root/intermediate that signed the database server chain.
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

  const sslOptions = getDatabaseSslOptions(key, config);
  let connectionUrl = url;

  if (sslOptions) {
    // pg-connection-string URL SSL settings can override dialectOptions.ssl.
    // Remove only URL SSL parameters and pass the trusted CA explicitly.
    const parsed = new URL(url);
    for (const parameter of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
      parsed.searchParams.delete(parameter);
    }
    connectionUrl = parsed.toString();
    options.dialectOptions = { ssl: sslOptions };
  }

  const sequelize = new Sequelize(connectionUrl, options);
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
