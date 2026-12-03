# Database Monitoring

Track per named connection:
- Current state and last successful connection time.
- Last health check and sanitized error code.
- Connection latency and failure/recovery counters.
- Circuit-breaker state and retry schedule.
- SQLite health, backup age, and synchronization lag.

Monitoring must be best-effort and must never block application startup.
