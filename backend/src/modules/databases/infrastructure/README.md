# Infrastructure

Provider-specific adapters belong here. Each adapter must expose a consistent
lifecycle contract (connect, healthCheck, close) and must not log credentials.

Initial adapter targets: MySQL, MariaDB, PostgreSQL, Microsoft SQL Server, and
the existing application SQLite store. Reuse or wrap existing adapters from
`modules/database-providers` rather than creating duplicate implementations.
