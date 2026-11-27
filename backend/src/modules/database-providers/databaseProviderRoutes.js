import express from "express";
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
