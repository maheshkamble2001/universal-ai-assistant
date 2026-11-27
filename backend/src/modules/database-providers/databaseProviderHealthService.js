import { createNeonPostgresAdapter } from "./adapters/neonPostgresAdapter.js";

/**
 * Performs an on-demand health check. No tables are created and no application
 * data is read or written. SQLite remains untouched.
 */
export async function checkNeonDatabaseHealth() {
  if (!process.env.NEON_DATABASE_URL?.trim()) {
    return {
      provider: "neon",
      status: "NOT_CONFIGURED",
      checkedAt: new Date().toISOString(),
    };
  }

  let adapter;
  try {
    adapter = createNeonPostgresAdapter();
    return await adapter.healthCheck();
  } catch (error) {
    return {
      provider: "neon",
      status: "CONFIGURATION_ERROR",
      errorCode: error?.code || "NEON_CONFIGURATION_ERROR",
      checkedAt: new Date().toISOString(),
    };
  } finally {
    await adapter?.close().catch(() => {});
  }
}
