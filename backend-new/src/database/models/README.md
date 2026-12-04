# Application Sequelize model registry

`registerApplicationModels.js` defines the current application model catalogue and in-database Sequelize associations. The database ownership is:
- Neon PostgreSQL: Users, Roles, Permissions, Role Permissions, Auth Sessions, Workspaces and Workspace Members.
- Prisma PostgreSQL: AI Providers, AI Models, AI Profiles and Provider Registry entities.
- Supabase PostgreSQL: Conversations, Messages, Approvals, Audit, Settings, Knowledge, Storage and Notifications.

`modelRegistry.js` waits for all three configured databases to report CONNECTED, obtains their Sequelize instances from the database runtime and registers models exactly once. It never calls `sync()`, creates tables or runs migrations. Cross-database IDs remain scalar values; do not define Sequelize associations across separate connections. Existing single-connection model entrypoints remain in place for compatibility until their consumers are migrated and tested.
