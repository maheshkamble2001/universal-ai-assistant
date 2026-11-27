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

/**
 * Performs a read-only connectivity check against Prisma Postgres.
 * No schema or application data is changed.
 */
export async function checkPrismaPostgresHealth() {
  if (!process.env.PRISMA_DATABASE_URL?.trim()) {
    return {
      provider: "prisma-postgres",
      status: "NOT_CONFIGURED",
      checkedAt: new Date().toISOString(),
    };
  }

  let adapter;
  try {
    const { createPrismaPostgresAdapter } = await import("./adapters/prismaPostgresAdapter.js");
    adapter = createPrismaPostgresAdapter();
    return await adapter.healthCheck();
  } catch (error) {
    return {
      provider: "prisma-postgres",
      status: "CONFIGURATION_ERROR",
      errorCode: error?.code || "PRISMA_CONFIGURATION_ERROR",
      checkedAt: new Date().toISOString(),
    };
  } finally {
    await adapter?.close().catch(() => {});
  }
}

/**
 * Performs a read-only connectivity check against Aiven PostgreSQL.
 * No schema or application data is changed.
 */
export async function checkAivenPostgresHealth() {
  if (!process.env.AIVEN_DATABASE_URL?.trim()) {
    return {
      provider: "aiven-postgres",
      status: "NOT_CONFIGURED",
      checkedAt: new Date().toISOString(),
    };
  }

  let adapter;
  try {
    const { createAivenPostgresAdapter } = await import("./adapters/aivenPostgresAdapter.js");
    adapter = createAivenPostgresAdapter();
    return await adapter.healthCheck();
  } catch (error) {
    return {
      provider: "aiven-postgres",
      status: "CONFIGURATION_ERROR",
      errorCode: error?.code || "AIVEN_CONFIGURATION_ERROR",
      checkedAt: new Date().toISOString(),
    };
  } finally {
    await adapter?.close().catch(() => {});
  }
}


/**
 * Performs a read-only connectivity check against Supabase PostgreSQL.
 * No schema or application data is changed.
 */
export async function checkSupabasePostgresHealth() {
  if (!process.env.SUPABASE_DATABASE_URL?.trim()) {
    return {
      provider: "supabase-postgres",
      status: "NOT_CONFIGURED",
      checkedAt: new Date().toISOString(),
    };
  }

  let adapter;
  try {
    const { createSupabasePostgresAdapter } = await import("./adapters/supabasePostgresAdapter.js");
    adapter = createSupabasePostgresAdapter();
    return await adapter.healthCheck();
  } catch (error) {
    return {
      provider: "supabase-postgres",
      status: "CONFIGURATION_ERROR",
      errorCode: error?.code || "SUPABASE_CONFIGURATION_ERROR",
      checkedAt: new Date().toISOString(),
    };
  } finally {
    await adapter?.close().catch(() => {});
  }
}
