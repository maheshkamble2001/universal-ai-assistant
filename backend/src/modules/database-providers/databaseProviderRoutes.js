import express from "express";
import { stat } from "node:fs/promises";
import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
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
