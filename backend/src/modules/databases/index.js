export { SUPPORTED_DATABASE_TYPES, isSupportedDatabaseType } from "./domain/databaseTypes.js";
export { DatabaseConnectionManager } from "./application/connectionManager.js";
export { shouldUseSqliteFallback } from "./application/failoverPolicy.js";
export { createMysqlAdapter } from "./infrastructure/adapters/mysqlAdapter.js";
export { createMariadbAdapter } from "./infrastructure/adapters/mariadbAdapter.js";
export { createPostgresAdapter } from "./infrastructure/adapters/postgresAdapter.js";
export { createMssqlAdapter } from "./infrastructure/adapters/mssqlAdapter.js";
export { createSqliteAdapter } from "./infrastructure/adapters/sqliteAdapter.js";
export { registerDefaultDatabaseAdapters } from "./infrastructure/adapters/adapterRegistry.js";
