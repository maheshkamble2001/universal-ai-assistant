import { Sequelize } from "sequelize";

const DEFAULT_POOL = Object.freeze({ max: 5, min: 0, acquire: 15_000, idle: 10_000 });

function requiredString(value, field) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw Object.assign(new Error(`Database ${field} is required.`), {
      code: "DATABASE_CONFIG_INVALID",
      field,
    });
  }
  return normalized;
}

function boundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

/**
 * Creates a lazy Sequelize adapter for one SQL dialect.
 * The caller owns credentials; this adapter never logs or returns its config.
 */
export function createSequelizeAdapter({
  dialect,
  SequelizeClass = Sequelize,
  adapterName = dialect,
} = {}) {
  if (!dialect || typeof SequelizeClass !== "function") {
    throw new TypeError("A Sequelize constructor and dialect are required.");
  }

  return function createAdapter(config = {}) {
    let sequelize;
    let closed = false;

    function getInstance() {
      if (sequelize) return sequelize;

      const options = {
        dialect,
        logging: false,
        pool: {
          max: boundedInteger(config.pool?.max, DEFAULT_POOL.max, 1, 20),
          min: boundedInteger(config.pool?.min, DEFAULT_POOL.min, 0, 10),
          acquire: boundedInteger(config.pool?.acquire, DEFAULT_POOL.acquire, 1_000, 60_000),
          idle: boundedInteger(config.pool?.idle, DEFAULT_POOL.idle, 1_000, 60_000),
        },
        retry: { max: 0 },
        define: { freezeTableName: true, timestamps: false },
      };

      if (config.host) options.host = String(config.host).trim();
      if (config.port !== undefined && config.port !== null && config.port !== "") {
        const port = Number(config.port);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw Object.assign(new Error("Database port is invalid."), {
            code: "DATABASE_CONFIG_INVALID",
            field: "port",
          });
        }
        options.port = port;
      }
      if (config.timezone) options.timezone = String(config.timezone);
      if (config.ssl && typeof config.ssl === "object") {
        options.dialectOptions = { ...(options.dialectOptions || {}), ssl: config.ssl };
      }
      if (dialect === "mssql" && config.dialectOptions && typeof config.dialectOptions === "object") {
        const { options: mssqlOptions } = config.dialectOptions;
        if (mssqlOptions && typeof mssqlOptions === "object") {
          options.dialectOptions = {
            ...(options.dialectOptions || {}),
            options: {
              encrypt: mssqlOptions.encrypt !== false,
              trustServerCertificate: mssqlOptions.trustServerCertificate === true,
              enableArithAbort: true,
            },
          };
        }
      }

      if (config.url) {
        options.dialect = dialect;
        sequelize = new SequelizeClass(String(config.url), options);
      } else {
        const database = requiredString(config.database, "database");
        const username = requiredString(config.username, "username");
        const password = String(config.password ?? "");
        if (!config.host) {
          throw Object.assign(new Error("Database host is required."), {
            code: "DATABASE_CONFIG_INVALID",
            field: "host",
          });
        }
        sequelize = new SequelizeClass(database, username, password, options);
      }
      return sequelize;
    }

    return {
      type: adapterName,
      getSequelize() {
        if (closed || !sequelize) throw Object.assign(new Error("Database adapter is not connected."), { code: "DATABASE_UNAVAILABLE" });
        return sequelize;
      },
      async connect() {
        closed = false;
        await getInstance().authenticate();
        return { status: "CONNECTED" };
      },
      async healthCheck() {
        try {
          await getInstance().authenticate();
          await getInstance().query("SELECT 1 AS health_check");
          return { status: "CONNECTED", checkedAt: new Date().toISOString() };
        } catch (error) {
          return {
            status: "DISCONNECTED",
            errorCode: error?.original?.code || error?.parent?.code || error?.code || "DATABASE_HEALTH_CHECK_FAILED",
            checkedAt: new Date().toISOString(),
          };
        }
      },
      async getStorageMetrics() {
        if (closed || !sequelize) {
          return { status: "NOT_REACHABLE", errorCode: "DATABASE_UNAVAILABLE", checkedAt: new Date().toISOString() };
        }
        const checkedAt = new Date().toISOString();
        try {
          let rows;
          if (dialect === "postgres") {
            [rows] = await sequelize.query(
              "SELECT current_database() AS database_name, pg_database_size(current_database())::bigint AS used_bytes"
            );
          } else if (dialect === "mysql" || dialect === "mariadb") {
            [rows] = await sequelize.query(
              "SELECT table_schema AS database_name, SUM(data_length + index_length) AS used_bytes FROM information_schema.tables WHERE table_schema = DATABASE() GROUP BY table_schema"
            );
          } else {
            return { status: "METRIC_UNSUPPORTED", checkedAt };
          }
          const row = Array.isArray(rows) ? rows[0] : null;
          if (!row) return { status: "CONNECTED", database: null, usedBytes: null, quotaBytes: null, availableBytes: null, checkedAt };
          const usedBytes = Number(row.used_bytes);
          return {
            status: "CONNECTED",
            database: row.database_name || null,
            usedBytes: Number.isFinite(usedBytes) ? usedBytes : null,
            quotaBytes: null,
            availableBytes: null,
            checkedAt,
          };
        } catch (error) {
          return {
            status: "METRIC_ERROR",
            errorCode: error?.original?.code || error?.parent?.code || error?.code || "DATABASE_STORAGE_METRIC_FAILED",
            checkedAt,
          };
        }
      },
      async query(sql, queryOptions = {}) {
        if (closed || !sequelize) {
          throw Object.assign(new Error("Database adapter is not connected."), {
            code: "DATABASE_UNAVAILABLE",
          });
        }
        return sequelize.query(sql, queryOptions);
      },
      async close() {
        if (!sequelize || closed) return;
        closed = true;
        const current = sequelize;
        sequelize = null;
        await current.close();
      },
    };
  };
}
