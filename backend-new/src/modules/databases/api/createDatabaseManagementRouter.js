import { Router } from "express";
import { createMasterAdminMiddleware } from "../../authorization/api/createMasterAdminMiddleware.js";

const EXPECTED_DATABASES = Object.freeze([
  { id: "neon", name: "Neon PostgreSQL", purpose: "Users, roles, permissions, auth sessions and workspaces", role: "application" },
  { id: "prisma", name: "Prisma PostgreSQL", purpose: "AI providers, AI models, AI profiles and provider registry", role: "application" },
  { id: "supabase", name: "Supabase PostgreSQL", purpose: "Chat, knowledge, audit logs, approvals, settings, storage and notifications", role: "application" },
]);

function publicStatus(connection) {
  return {
    id: connection.id,
    name: connection.name,
    type: connection.type,
    role: connection.role,
    status: connection.status,
    enabled: connection.enabled,
    lastConnectedAt: connection.lastConnectedAt,
    lastCheckedAt: connection.lastCheckedAt,
    errorCode: connection.lastErrorCode || null,
  };
}

export function createDatabaseManagementRouter({ authenticate, databaseRuntime } = {}) {
  if (typeof authenticate !== "function" || !databaseRuntime ||
      typeof databaseRuntime.statuses !== "function" ||
      typeof databaseRuntime.check !== "function") {
    throw new TypeError("Authentication and database runtime are required.");
  }

  const router = Router();
  router.use(authenticate, createMasterAdminMiddleware());

  router.get("/", (_req, res) => {
    const statuses = new Map(databaseRuntime.statuses().map((item) => [item.id, item]));
    const databases = EXPECTED_DATABASES.map((definition) => {
      const current = statuses.get(definition.id);
      return {
        ...definition,
        configured: Boolean(current),
        ...(current ? publicStatus(current) : { status: "NOT_CONFIGURED", enabled: false }),
      };
    });
    return res.status(200).json({
      success: true,
      data: { databases, checkedAt: new Date().toISOString() },
    });
  });

  router.get("/health", async (_req, res, next) => {
    try {
      const statuses = new Map(databaseRuntime.statuses().map((item) => [item.id, item]));
      const databases = await Promise.all(EXPECTED_DATABASES.map(async (definition) => {
        const current = statuses.get(definition.id);
        if (!current) return { ...definition, configured: false, status: "NOT_CONFIGURED", checkedAt: new Date().toISOString() };
        if (!current.enabled) return { ...definition, ...publicStatus(current), configured: true, status: "DISABLED" };
        const checked = await databaseRuntime.check(definition.id);
        return {
          ...definition,
          ...publicStatus(checked),
          configured: true,
          health: checked.health || null,
          status: checked.health?.status || checked.status,
          latencyMs: checked.health?.latencyMs ?? null,
          checkedAt: checked.health?.checkedAt || new Date().toISOString(),
        };
      }));
      const connected = databases.filter((item) => item.status === "CONNECTED").length;
      return res.status(200).json({
        success: true,
        data: {
          databases,
          summary: { total: databases.length, configured: databases.filter((item) => item.configured).length, connected, unavailable: databases.filter((item) => item.configured && item.status !== "CONNECTED").length },
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/storage", async (_req, res) => {
    const statuses = new Map(databaseRuntime.statuses().map((item) => [item.id, item]));
    const storage = await Promise.all(EXPECTED_DATABASES.map(async (definition) => {
      const current = statuses.get(definition.id);
      if (!current) return { ...definition, provider: definition.id, configured: false, status: "NOT_CONFIGURED", usedBytes: null, quotaBytes: null, availableBytes: null };
      if (!current.enabled || current.status !== "CONNECTED") {
        return { ...definition, provider: definition.id, configured: true, status: current.status === "DISABLED" ? "DISABLED" : "NOT_REACHABLE", usedBytes: null, quotaBytes: null, availableBytes: null };
      }
      try {
        const adapter = databaseRuntime.getAdapter(definition.id);
        if (typeof adapter.getStorageMetrics !== "function") {
          return { ...definition, provider: definition.id, configured: true, status: "METRIC_UNSUPPORTED", usedBytes: null, quotaBytes: null, availableBytes: null };
        }
        const metrics = await adapter.getStorageMetrics();
        return { ...definition, provider: definition.id, configured: true, ...metrics };
      } catch (error) {
        return { ...definition, provider: definition.id, configured: true, status: "METRIC_ERROR", errorCode: error?.code || "DATABASE_STORAGE_METRIC_FAILED", usedBytes: null, quotaBytes: null, availableBytes: null, checkedAt: new Date().toISOString() };
      }
    }));
    return res.status(200).json({
      success: true,
      data: { storage, summary: { providers: storage.length, measured: storage.filter((item) => Number.isFinite(item.usedBytes)).length }, checkedAt: new Date().toISOString() },
    });
  });

  router.post("/:databaseId/check", async (req, res, next) => {
    try {
      const definition = EXPECTED_DATABASES.find((item) => item.id === req.params.databaseId);
      if (!definition) return res.status(404).json({ success: false, message: "Database provider was not found.", code: "DATABASE_PROVIDER_NOT_FOUND" });
      const current = databaseRuntime.statuses().find((item) => item.id === definition.id);
      if (!current) return res.status(200).json({ success: true, data: { ...definition, configured: false, status: "NOT_CONFIGURED", checkedAt: new Date().toISOString() } });
      const checked = await databaseRuntime.check(definition.id);
      const status = checked.health?.status || checked.status;
      return res.status(200).json({
        success: true,
        data: {
          ...definition,
          ...publicStatus(checked),
          configured: true,
          status,
          latencyMs: checked.health?.latencyMs ?? null,
          health: checked.health || null,
          checkedAt: checked.health?.checkedAt || new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
