# Redis infrastructure
Redis provides shared, expiring state for authentication sessions, login throttling, password-reset tokens and ECDH transport-encryption sessions. SQL remains the source of truth for users, roles and menu permissions. Configure REDIS_URL and optionally REDIS_KEY_PREFIX. No production in-memory fallback is permitted for security-sensitive state.
