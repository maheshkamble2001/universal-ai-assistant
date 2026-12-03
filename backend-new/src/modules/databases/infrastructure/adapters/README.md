# Database adapters

The adapters implement the connection-manager contract: `connect()`, `healthCheck()`, and `close()`. SQL adapters also expose `query()`.

## Supported adapters

- MySQL: Sequelize MySQL dialect, using the installed `mysql2` driver.
- MariaDB: Sequelize MariaDB dialect, using the installed `mariadb` driver.
- PostgreSQL: Sequelize PostgreSQL dialect, using the installed `pg` driver.
- Microsoft SQL Server: Sequelize MSSQL dialect, using the installed `tedious` driver.
- SQLite: wraps an injected, already-open `better-sqlite3` connection.

## Configuration

Remote SQL adapters accept either a connection URL (`url`) or `host`, `port`, `database`, `username`, and `password`. Pool settings are bounded by the adapter. SQL logging and automatic query retries are disabled by default. TLS can be supplied through a validated `ssl` object; MSSQL encryption is enabled by default when its dialect options are used.

Do not store plaintext credentials in source control or logs. The connection manager currently remains in-memory; encrypted persistence and admin APIs are separate implementation steps.

## SQLite safety

The SQLite adapter does not create or migrate a database file. Pass the existing application connection (or a getter for it) when registering adapters. The shared connection is not closed by default. This keeps the existing `src/config/database.js` database in control of the application lifecycle.

## Query portability

The remote adapters delegate to Sequelize's query interface. SQLite uses better-sqlite3 statement methods; call it with `{ method: "all" | "get" | "run", params }`. SQL syntax, parameter binding, transaction behavior, and returned values are not universally portable across database dialects. Use repositories for cross-database application operations rather than copying raw SQL between providers.
