# Database Management API

Planned Master-Admin-only endpoints:
- List registered connections and redacted health status.
- Add and update a named connection.
- Test a connection without exposing secrets.
- Enable, disable, and remove a connection.
- Configure SQLite backup scope and synchronization policy.

Connection credentials must be encrypted before persistence. Never return a
connection string, password, certificate contents, or private key in API output.
