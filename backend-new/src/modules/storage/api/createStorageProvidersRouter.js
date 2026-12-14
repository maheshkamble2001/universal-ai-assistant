import { Router } from "express";

const SETTING_KEY = "storage.routing";

function isMasterAdmin(req) {
  return Number(req.auth?.roleId ?? req.auth?.role_id) === 1 && req.auth?.isMasterAdmin === true;
}

/** Storage provider status and Master Admin-only routing configuration. */
export function createStorageProvidersRouter({ authenticate, storageRuntime, AdminSetting = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Storage authentication middleware is required.");
  if (!storageRuntime || typeof storageRuntime.listProviders !== "function" || typeof storageRuntime.health !== "function") {
    throw new TypeError("Storage runtime is required.");
  }
  const router = Router();
  router.use(authenticate);

  router.get("/", async (_req, res, next) => {
    try {
      const [providers, health] = await Promise.all([
        Promise.resolve(storageRuntime.listProviders()),
        storageRuntime.health(),
      ]);
      const saved = AdminSetting ? await AdminSetting.findByPk(SETTING_KEY) : null;
      let persistedRouting = null;
      try { persistedRouting = saved?.setting_value ? JSON.parse(saved.setting_value) : null; } catch { persistedRouting = null; }
      return res.json({
        success: true,
        data: {
          selectedProviderId: storageRuntime.providerManager.getDefaultProviderId(),
          routing: storageRuntime.providerManager.getRoutingConfiguration?.() || null,
          persistedRouting,
          providers,
          health,
        },
      });
    } catch (error) { return next(error); }
  });


  router.post("/:providerId/test", async (req, res) => {
    const providerId = String(req.params.providerId || "").toLowerCase();
    try {
      const provider = storageRuntime.providerManager.get(providerId);
      const startedAt = Date.now();
      const result = await provider.health();
      const available = result?.available !== false;
      return res.status(available ? 200 : 503).json({
        success: available,
        data: {
          providerId,
          available,
          latencyMs: Date.now() - startedAt,
          checkedAt: new Date().toISOString(),
        },
        message: available ? "Storage provider connection test passed." : "Storage provider is not available.",
      });
    } catch (error) {
      return res.status(503).json({
        success: false,
        code: error?.code || "STORAGE_PROVIDER_TEST_FAILED",
        message: "Storage provider connection test failed.",
        data: { providerId, available: false },
      });
    }
  });

  router.put("/routing", async (req, res, next) => {
    let previousRouting = null;
    let routingChanged = false;
    try {
      if (!isMasterAdmin(req)) return res.status(403).json({ success: false, code: "MASTER_ADMIN_REQUIRED", message: "Only Master Admin can change system-wide storage routing." });
      if (!AdminSetting) return res.status(503).json({ success: false, code: "STORAGE_SETTINGS_UNAVAILABLE", message: "Existing admin settings storage is unavailable." });
      const input = req.body?.routing;
      if (!input || typeof input !== "object" || Array.isArray(input)) return res.status(400).json({ success: false, code: "STORAGE_ROUTING_INVALID", message: "A routing configuration object is required." });
      previousRouting = storageRuntime.providerManager.getRoutingConfiguration?.() || null;
      const routing = storageRuntime.providerManager.updateRoutingConfiguration(input);
      routingChanged = true;
      const now = new Date().toISOString();
      const actorId = Number(req.auth?.userId) || null;
      const existing = await AdminSetting.findByPk(SETTING_KEY);
      const values = {
        setting_key: SETTING_KEY,
        setting_value: JSON.stringify(routing),
        value_type: "JSON",
        category: "STORAGE",
        updated_by: actorId,
        updated_at: now,
      };
      if (existing) await existing.update(values);
      else await AdminSetting.create(values);
      return res.json({ success: true, message: "Storage routing configuration saved.", data: routing });
    } catch (error) {
      if (routingChanged && previousRouting) {
        try { storageRuntime.providerManager.updateRoutingConfiguration(previousRouting); }
        catch { /* Keep the original persistence error as the response. */ }
      }
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 500).json({
        success: false,
        code: error?.code || "STORAGE_ROUTING_SAVE_FAILED",
        message: error?.message || "Storage routing could not be saved.",
      });
    }
  });
  return router;
}
