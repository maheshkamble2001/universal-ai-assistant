const TRANSIENT_DATABASE_CODES = new Set([
  "DATABASE_UNAVAILABLE",
  "DATABASE_CONNECTION_FAILED",
  "DATABASE_STARTUP_FAILED",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  "57P01",
  "57P02",
  "57P03",
  "08000",
  "08003",
  "08006",
  "08001",
  "08004",
  "08007",
  "08P01",
]);

function errorCode(error) {
  return error?.original?.code
    || error?.parent?.code
    || error?.cause?.code
    || error?.code
    || error?.name
    || "DATABASE_OPERATION_FAILED";
}

export function isTransientDatabaseFailure(error) {
  const code = errorCode(error);
  return TRANSIENT_DATABASE_CODES.has(code)
    || /^Sequelize(Connection|HostNotFound|ConnectionRefused|Timeout|ConnectionAcquireTimeout)/.test(code);
}

/**
 * Runs a repository operation on its owning PostgreSQL database and invokes
 * an explicitly supplied SQLite implementation only for connectivity failures.
 *
 * The caller owns schema mapping and transaction boundaries. This prevents
 * application/validation/constraint errors from being mistaken for outages.
 */
export function createDatabaseFailoverExecutor({ databaseRuntime, logger = console } = {}) {
  if (!databaseRuntime || typeof databaseRuntime.getAdapter !== "function") {
    throw new TypeError("A database runtime with getAdapter() is required.");
  }

  return Object.freeze({
    async execute({
      primaryDatabase,
      operation,
      executePrimary,
      executeSqliteFallback,
    } = {}) {
      const primaryId = String(primaryDatabase || "").trim().toLowerCase();
      const operationName = String(operation || "").trim();
      if (!primaryId || primaryId === "sqlite") {
        throw new TypeError("A non-SQLite primaryDatabase is required.");
      }
      if (!operationName) throw new TypeError("An operation name is required.");
      if (typeof executePrimary !== "function" || typeof executeSqliteFallback !== "function") {
        throw new TypeError("Both primary and SQLite fallback handlers are required.");
      }

      try {
        const primaryAdapter = databaseRuntime.getAdapter(primaryId);
        const data = await executePrimary(primaryAdapter);
        return { data, database: primaryId, mode: "primary", operation: operationName };
      } catch (primaryError) {
        if (!isTransientDatabaseFailure(primaryError)) throw primaryError;

        let sqliteAdapter;
        try {
          sqliteAdapter = databaseRuntime.getAdapter("sqlite");
        } catch (sqliteUnavailableError) {
          const unavailable = new AggregateError(
            [primaryError, sqliteUnavailableError],
            "The primary database is unavailable and the SQLite backup cannot be reached.",
          );
          unavailable.code = "DATABASE_PRIMARY_AND_BACKUP_UNAVAILABLE";
          unavailable.primaryErrorCode = errorCode(primaryError);
          unavailable.backupErrorCode = errorCode(sqliteUnavailableError);
          throw unavailable;
        }

        try {
          const data = await executeSqliteFallback(sqliteAdapter, {
            primaryDatabase: primaryId,
            operation: operationName,
            primaryErrorCode: errorCode(primaryError),
          });
          logger?.warn?.("database.failover.sqlite.active", {
            primaryDatabase: primaryId,
            operation: operationName,
            primaryErrorCode: errorCode(primaryError),
          });
          return {
            data,
            database: "sqlite",
            mode: "fallback",
            operation: operationName,
            primaryDatabase: primaryId,
            fallbackReason: errorCode(primaryError),
          };
        } catch (backupError) {
          const unavailable = new AggregateError(
            [primaryError, backupError],
            "The primary database failed and the SQLite fallback operation also failed.",
          );
          unavailable.code = "DATABASE_FAILOVER_OPERATION_FAILED";
          unavailable.primaryErrorCode = errorCode(primaryError);
          unavailable.backupErrorCode = errorCode(backupError);
          throw unavailable;
        }
      }
    },
  });
}
