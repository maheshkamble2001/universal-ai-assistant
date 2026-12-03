import { createMysqlAdapter } from "./mysqlAdapter.js";
import { createMariadbAdapter } from "./mariadbAdapter.js";
import { createPostgresAdapter } from "./postgresAdapter.js";
import { createMssqlAdapter } from "./mssqlAdapter.js";
import { createSqliteAdapter } from "./sqliteAdapter.js";

/**
 * Registers the SQL adapters with a DatabaseConnectionManager.
 * SQLite must be explicitly wired to the already-open application connection.
 */
export function registerDefaultDatabaseAdapters(manager, {
  sqliteConnection = null,
  getSqliteConnection = null,
  closeOwnedSqliteConnection = false,
} = {}) {
  if (!manager || typeof manager.registerAdapter !== "function") {
    throw new TypeError("A DatabaseConnectionManager instance is required.");
  }

  manager.registerAdapter("mysql", createMysqlAdapter);
  manager.registerAdapter("mariadb", createMariadbAdapter);
  manager.registerAdapter("postgres", createPostgresAdapter);
  manager.registerAdapter("mssql", createMssqlAdapter);
  manager.registerAdapter("sqlite", (config = {}) => createSqliteAdapter({
    connection: config.connection || sqliteConnection,
    getConnection: config.getConnection || getSqliteConnection,
    closeOwnedConnection: config.closeOwnedConnection === true || closeOwnedSqliteConnection,
  }));

  return manager;
}
