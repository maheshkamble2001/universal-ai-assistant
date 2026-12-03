# Database Synchronization

Synchronization must be explicit and conflict-aware:
- Durable outbox for accepted fallback writes.
- Idempotency keys and duplicate detection.
- Per-connection/table checkpoints.
- Retry with backoff and dead-letter handling.
- Schema compatibility checks.
- Conflict detection and audit records.

Do not automatically overwrite remote or SQLite records when both sides changed.
