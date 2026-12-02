import express from "express";
import { stat, statfs } from "node:fs/promises";
import { dirname } from "node:path";
import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { createNeonPostgresAdapter } from "./adapters/neonPostgresAdapter.js";
import { createPrismaPostgresAdapter } from "./adapters/prismaPostgresAdapter.js";
import { createAivenPostgresAdapter } from "./adapters/aivenPostgresAdapter.js";
import { createSupabasePostgresAdapter } from "./adapters/supabasePostgresAdapter.js";
import { checkNeonDatabaseHealth, checkPrismaPostgresHealth, checkAivenPostgresHealth, checkSupabasePostgresHealth } from "./databaseProviderHealthService.js";

const router = express.Router();

router.use(authMiddleware);

// Database connection details are Master Admin-only. The response deliberately
// excludes hostnames, usernames, connection strings, and credentials.
router.get("/neon/health", async (req, res) => {
  if (req.user?.isMasterAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Only the Master Admin can view database provider health.",
    });
  }

  const health = await checkNeonDatabaseHealth();
  const statusCode = health.status === "CONNECTED" ? 200 : 503;
  return res.status(statusCode).json({
    success: health.status === "CONNECTED",
    message: health.status === "CONNECTED"
      ? "Neon PostgreSQL connection is healthy."
      : "Neon PostgreSQL is not currently healthy.",
    data: health,
  });
});

router.get("/prisma-postgres/health", async (req, res) => {
  if (req.user?.isMasterAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Only the Master Admin can view database provider health.",
    });
  }

  const health = await checkPrismaPostgresHealth();
  const statusCode = health.status === "CONNECTED" ? 200 : 503;
  return res.status(statusCode).json({
    success: health.status === "CONNECTED",
    message: health.status === "CONNECTED"
      ? "Prisma Postgres connection is healthy."
      : "Prisma Postgres is not currently healthy.",
    data: health,
  });
});


router.get("/aiven-postgres/health", async (req, res) => {
  if (req.user?.isMasterAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Only the Master Admin can view database provider health.",
    });
  }

  const health = await checkAivenPostgresHealth();
  const statusCode = health.status === "CONNECTED" ? 200 : 503;
  return res.status(statusCode).json({
    success: health.status === "CONNECTED",
    message: health.status === "CONNECTED"
      ? "Aiven PostgreSQL connection is healthy."
      : "Aiven PostgreSQL is not currently healthy.",
    data: health,
  });
});


router.get("/sqlite/storage", async (req, res) => {
  if (req.user?.isMasterAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Only the Master Admin can view database storage metrics.",
    });
  }

  try {
    const databasePath = db.name;
    const readFileSize = async (filePath) => {
      try {
        const file = await stat(filePath);
        return file.isFile() ? file.size : 0;
      } catch (error) {
        if (error?.code === "ENOENT") return 0;
        throw error;
      }
    };

    const [fileSizeBytes, walSizeBytes, shmSizeBytes] = await Promise.all([
      readFileSize(databasePath),
      readFileSize(`${databasePath}-wal`),
      readFileSize(`${databasePath}-shm`),
    ]);
    const pageCount = Number(db.pragma("page_count", { simple: true }));
    const pageSize = Number(db.pragma("page_size", { simple: true }));
    const freePages = Number(db.pragma("freelist_count", { simple: true }));

    return res.status(200).json({
      success: true,
      data: {
        provider: "sqlite",
        status: "CONNECTED",
        fileSizeBytes,
        walSizeBytes,
        shmSizeBytes,
        totalOnDiskBytes: fileSizeBytes + walSizeBytes + shmSizeBytes,
        allocatedDatabaseBytes: pageCount * pageSize,
        pageCount,
        pageSize,
        freePages,
        checkedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("SQLite storage metrics failed:", error?.message || error);
    return res.status(500).json({
      success: false,
      message: "Unable to read SQLite storage metrics.",
    });
  }
});


const postgresStorageProviders = [
  { id: "neon", name: "Neon PostgreSQL", envKey: "NEON_DATABASE_URL", createAdapter: createNeonPostgresAdapter },
  { id: "prisma-postgres", name: "Prisma PostgreSQL", envKey: "PRISMA_DATABASE_URL", createAdapter: createPrismaPostgresAdapter },
  { id: "aiven-postgres", name: "Aiven PostgreSQL", envKey: "AIVEN_DATABASE_URL", createAdapter: createAivenPostgresAdapter },
  { id: "supabase-postgres", name: "Supabase PostgreSQL", envKey: "SUPABASE_DATABASE_URL", createAdapter: createSupabasePostgresAdapter },
];

async function readPostgresStorage(provider) {
  if (!process.env[provider.envKey]?.trim()) {
    return { provider: provider.id, name: provider.name, status: "NOT_CONFIGURED", usedBytes: null, quotaBytes: null, availableBytes: null };
  }

  let adapter;
  try {
    adapter = provider.createAdapter();
    const result = await adapter.query(
      "SELECT current_database() AS database_name, pg_database_size(current_database())::bigint AS used_bytes",
    );
    const row = result.rows?.[0] || {};
    return {
      provider: provider.id,
      name: provider.name,
      status: "CONNECTED",
      database: row.database_name || null,
      usedBytes: row.used_bytes != null ? Number(row.used_bytes) : null,
      quotaBytes: null,
      availableBytes: null,
      quotaStatus: "NOT_EXPOSED_BY_SQL",
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      provider: provider.id,
      name: provider.name,
      status: "NOT_REACHABLE",
      errorCode: error?.code || "STORAGE_METRICS_FAILED",
      usedBytes: null,
      quotaBytes: null,
      availableBytes: null,
      checkedAt: new Date().toISOString(),
    };
  } finally {
    await adapter?.close().catch(() => {});
  }
}

router.get("/storage", async (req, res) => {
  if (req.user?.isMasterAdmin !== true) {
    return res.status(403).json({ success: false, message: "Only the Master Admin can view database storage metrics." });
  }

  try {
    const databasePath = db.name;
    const readFileSize = async (filePath) => {
      try {
        const file = await stat(filePath);
        return file.isFile() ? file.size : 0;
      } catch (error) {
        if (error?.code === "ENOENT") return 0;
        throw error;
      }
    };
    const [fileSizeBytes, walSizeBytes, shmSizeBytes, filesystem] = await Promise.all([
      readFileSize(databasePath),
      readFileSize(`${databasePath}-wal`),
      readFileSize(`${databasePath}-shm`),
      statfs(dirname(databasePath)),
    ]);
    const pageCount = Number(db.pragma("page_count", { simple: true }));
    const pageSize = Number(db.pragma("page_size", { simple: true }));
    const freePages = Number(db.pragma("freelist_count", { simple: true }));
    const filesystemTotalBytes = Number(filesystem.blocks) * Number(filesystem.bsize);
    const filesystemAvailableBytes = Number(filesystem.bavail) * Number(filesystem.bsize);
    const filesystemUsedPercent = filesystemTotalBytes > 0
      ? Number((((filesystemTotalBytes - filesystemAvailableBytes) / filesystemTotalBytes) * 100).toFixed(1))
      : null;
    const sqlite = {
      provider: "sqlite",
      name: "SQLite (Primary)",
      status: "CONNECTED",
      usedBytes: fileSizeBytes + walSizeBytes + shmSizeBytes,
      databaseFileBytes: fileSizeBytes,
      walBytes: walSizeBytes,
      shmBytes: shmSizeBytes,
      allocatedDatabaseBytes: pageCount * pageSize,
      freePages,
      quotaBytes: null,
      availableBytes: null,
      filesystemTotalBytes,
      filesystemAvailableBytes,
      filesystemUsedPercent,
      quotaStatus: "SHARED_LOCAL_FILESYSTEM",
      checkedAt: new Date().toISOString(),
    };
    const postgres = await Promise.all(postgresStorageProviders.map(readPostgresStorage));
    return res.status(200).json({
      success: true,
      data: {
        databases: [sqlite, ...postgres],
        checkedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Database storage overview failed:", error?.message || error);
    return res.status(500).json({ success: false, message: "Unable to load database storage metrics." });
  }
});

export default router;


router.get("/supabase-postgres/health", async (req, res) => {
  if (req.user?.isMasterAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Only the Master Admin can view database provider health.",
    });
  }

  const health = await checkSupabasePostgresHealth();
  const statusCode = health.status === "CONNECTED" ? 200 : 503;
  return res.status(statusCode).json({
    success: health.status === "CONNECTED",
    message: health.status === "CONNECTED"
      ? "Supabase PostgreSQL connection is healthy."
      : "Supabase PostgreSQL is not currently healthy.",
    data: health,
  });
});
