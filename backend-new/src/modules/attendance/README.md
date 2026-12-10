# Attendance Feature Module
Isolated destination for the supplied SchemeAttendanceApi ZIP; not mounted in the Universal AI Assistant runtime yet.

## Source inventory
14 Sequelize models: admin users, user types, states, menu modules/access codes, role access, scheme master, schemes, batches, students, three attendance tables and settings. Admin controllers cover login, user/role/menu access, schemes, batches, students, settings and attendance/reporting. User controller handles student register/login/logout. Client API exposes legacy AES endpoints.

## Imported foundations
- `infrastructure/persistence/registerAttendanceModels.js`: defines the source tables, fields, indexes and associations on an injected Sequelize connection. It does not connect, sync, alter, migrate or write data.
- `api/routeManifest.js`: records the source route inventory. Generated attendance report is marked admin-protected in target even though ZIP left it unauthenticated.
- Route manifest is documentation only; no routes are mounted before controller/use-case and auth migration.

## Rules
Use a separate named DB connection; do not merge tables into the assistant identity database. Never run sequelize.sync/alter or automatic migrations. Port controllers into use cases and thin controllers; preserve endpoint contracts after tests. Never copy .env, database config, Firebase service-account, logs, exports or credentials from ZIP.

## Encryption
ZIP uses CryptoJS passphrase AES, AES-128-ECB, AES-256-CBC with fixed derivation inputs, a caller-supplied secret_key and a remote password crypto service. ECB/CBC lack authenticated encryption and client-chosen keys do not establish trust. New API traffic uses existing ECDH session + AES-256-GCM when ENCRYPTION_ENABLED=true; HTTPS remains required. Legacy formats are not the default and must be isolated/time-limited if client compatibility requires them.

## Source issues
The source registers scheme-dropdown twice; generated report lacks auth; user auth middleware does not await a login-history check before next(); some response helpers bypass encryption. Other AI/video/payment/email/S3 workers need separate dependency review before import.
