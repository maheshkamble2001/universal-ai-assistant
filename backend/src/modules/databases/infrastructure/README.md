# Infrastructure

Provider-specific adapters live in `adapters/`. The first adapter set is implemented:
MySQL, MariaDB, PostgreSQL, Microsoft SQL Server, and a wrapper for the existing
application SQLite connection. They follow a consistent lifecycle contract
(`connect`, `healthCheck`, `close`); SQL adapters also expose `query`.

The remote adapters use the already-declared Sequelize dialect drivers and create
connections lazily. The SQLite adapter requires an injected existing
`better-sqlite3` connection and never creates a second database file.

Existing implementations under `modules/database-providers/` are intentionally
untouched until parity and integration tests are complete.
