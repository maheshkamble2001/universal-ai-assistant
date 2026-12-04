# Database infrastructure

The application uses Sequelize adapters through a single DatabaseConnectionManager and DatabaseRuntime. Configure optional PostgreSQL URLs with NEON_DATABASE_URL, PRISMA_DATABASE_URL and SUPABASE_DATABASE_URL. Connections are opened concurrently; a failure is recorded for that connection and does not prevent the other configured databases or HTTP server from starting.

SQLite is a secondary/backup adapter only. It must wrap an existing better-sqlite3 connection injected by its owner; the adapter never creates a file or initializes schemas. Do not route primary application writes to SQLite automatically. Read fallback requires an explicitly healthy and fresh replica; write fallback additionally requires an idempotency key and durable outbox.

Connection status APIs never return connection URLs, usernames, passwords or certificate contents. No model sync or schema DDL is performed by the runtime. Sequelize pool defaults are conservative and configurable per connection; scale pool limits only after measuring total database connection budgets.
