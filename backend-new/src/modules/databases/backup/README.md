# SQLite Backup and Restore

SQLite is the local fallback/backup store. Backup work must include:
- Per-database and per-table selection.
- Consistent snapshots and integrity checks.
- Backup metadata, retention, and audit history.
- Restore preview and explicit approval before destructive restore.
- Verification that required tables and records are present before failover reads.

A remote connection failure does not itself prove that the SQLite copy is current.
