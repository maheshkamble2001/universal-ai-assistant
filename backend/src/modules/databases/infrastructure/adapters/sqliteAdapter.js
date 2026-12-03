/**
 * Adapter for the application's existing better-sqlite3 connection.
 * It never creates a database file and does not close the shared connection
 * unless closeOwnedConnection is explicitly enabled by the owner.
 */
export function createSqliteAdapter({
  connection = null,
  getConnection = null,
  closeOwnedConnection = false,
} = {}) {
  let db = connection;
  let connected = false;

  function resolveConnection() {
    const current = typeof getConnection === "function" ? getConnection() : db;
    if (!current || typeof current.prepare !== "function") {
      throw Object.assign(
        new Error("An existing better-sqlite3 connection must be injected; SQLite files are not created automatically."),
        { code: "SQLITE_CONNECTION_REQUIRED" },
      );
    }
    return current;
  }

  return {
    type: "sqlite",
    async connect() {
      db = resolveConnection();
      if (db.open === false) {
        throw Object.assign(new Error("The injected SQLite connection is closed."), {
          code: "SQLITE_CONNECTION_CLOSED",
        });
      }
      db.prepare("SELECT 1 AS health_check").get();
      connected = true;
      return { status: "CONNECTED" };
    },
    async healthCheck() {
      try {
        const current = resolveConnection();
        if (current.open === false) throw Object.assign(new Error("SQLite connection is closed."), {
          code: "SQLITE_CONNECTION_CLOSED",
        });
        current.prepare("SELECT 1 AS health_check").get();
        connected = true;
        return { status: "CONNECTED", checkedAt: new Date().toISOString() };
      } catch (error) {
        connected = false;
        return {
          status: "DISCONNECTED",
          errorCode: error?.code || "SQLITE_HEALTH_CHECK_FAILED",
          checkedAt: new Date().toISOString(),
        };
      }
    },
    query(sql, { method = "all", params = [] } = {}) {
      if (!connected) {
        throw Object.assign(new Error("SQLite adapter is not connected."), {
          code: "DATABASE_UNAVAILABLE",
        });
      }
      if (!["all", "get", "run"].includes(method)) {
        throw Object.assign(new Error("SQLite query method must be all, get, or run."), {
          code: "SQLITE_QUERY_METHOD_INVALID",
        });
      }
      const statement = resolveConnection().prepare(sql);
      return Array.isArray(params) ? statement[method](...params) : statement[method](params);
    },
    async close() {
      connected = false;
      if (closeOwnedConnection && db?.open !== false && typeof db?.close === "function") {
        db.close();
        db = null;
      }
    },
  };
}
