# New Backend
Parallel Feature-based Modular Monolith + Adapter Pattern. Existing backend remains active and untouched until feature parity tests and explicit cutover approval.
- src/app: bootstrap/composition
- src/core: config, errors, HTTP, middleware, security, logging
- src/modules/<feature>: API, application, domain, infrastructure
- src/shared: contracts, events, types
- tests: unit, integration, architecture
## Transport payload encryption
Use only ENCRYPTION_ENABLED=true|false. Missing value defaults false to preserve compatibility. When enabled, POST /api/crypto/session is the plaintext ECDH P-256 handshake. Client derives AES-256 key via HKDF-SHA256 using returned salt and info "universal-ai-assistant:v1". Send X-Crypto-Session-Id thereafter; API JSON requests and responses use {version:1,iv,ciphertext,tag} AES-256-GCM envelopes. HTTPS remains mandatory; headers and URL paths are not encrypted. Session storage is process-local, five-minute TTL, max 5,000 sessions; replace with shared secure adapter before multi-instance deployment. Client encryption, authenticated user/session binding, handshake rate limits and end-to-end tests are still required before production enablement.
Do not copy secrets, live DB files, backups, or user data.