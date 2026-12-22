import { Router } from "express";

const SETTING_KEY = "storage.routing";
const ROUTING_APPROVAL_ACTOR = Object.freeze({ type: "SYSTEM_SERVICE", id: "storage-routing" });

function isMasterAdmin(req) {
  return Number(req.auth?.roleId ?? req.auth?.role_id) === 1 && req.auth?.isMasterAdmin === true;
}

function createRoutingApprovalEnvelope(routing) {
  return {
    requestType: "STORAGE_ROUTING",
    target: { scope: "SYSTEM_STORAGE" },
    action: { operation: "UPDATE_STORAGE_ROUTING" },
    plan: { routing },
    planVersion: 1,
    riskLevel: "HIGH",
    requiredPermissions: ["storage.routing.update"],
  };
}

/** Storage provider status and approval-gated Master Admin routing configuration. */
export function createStorageProvidersRouter({ authenticate, storageRuntime, AdminSetting = null, approvalService = null } = {}) {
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

  router.put("/routing", async (req, res) => {
    let previousRouting = null;
    let routingChanged = false;
    let previousSetting = null;
    let settingCreated = false;
    let executionStarted = false;
    let approvalRequestId = null;
    try {
      if (!isMasterAdmin(req)) return res.status(403).json({ success: false, code: "MASTER_ADMIN_REQUIRED", message: "Only Master Admin can change system-wide storage routing." });
      if (!AdminSetting) return res.status(503).json({ success: false, code: "STORAGE_SETTINGS_UNAVAILABLE", message: "Existing admin settings storage is unavailable." });
      if (!approvalService) return res.status(503).json({ success: false, code: "APPROVALS_UNAVAILABLE", message: "Storage routing approvals are unavailable." });

      const input = req.body?.routing;
      if (!input || typeof input !== "object" || Array.isArray(input)) return res.status(400).json({ success: false, code: "STORAGE_ROUTING_INVALID", message: "A routing configuration object is required." });

      previousRouting = storageRuntime.providerManager.getRoutingConfiguration?.() || null;
      if (!previousRouting) return res.status(503).json({ success: false, code: "STORAGE_ROUTING_UNAVAILABLE", message: "Current storage routing could not be read safely." });

      // Reuse the provider manager's canonical validation and normalization without
      // leaving an unapproved routing change active.
      const routing = storageRuntime.providerManager.updateRoutingConfiguration(input);
      storageRuntime.providerManager.updateRoutingConfiguration(previousRouting);

      const envelope = createRoutingApprovalEnvelope(routing);
      const requestedApprovalId = req.body?.approvalRequestId;
      if (typeof requestedApprovalId !== "string" || !requestedApprovalId.trim()) {
        const approval = await approvalService.submit({ ...envelope, expiresInMinutes: 60 }, req.auth);
        return res.status(202).json({
          success: true,
          approvalRequired: true,
          message: "Storage routing approval request submitted. The active routing configuration has not changed.",
          data: {
            approvalRequestId: approval.requestId,
            status: approval.status,
            expiresAt: approval.expiresAt,
            routing,
          },
        });
      }

      approvalRequestId = requestedApprovalId.trim();
      await approvalService.authorizeExecution(approvalRequestId, envelope, ROUTING_APPROVAL_ACTOR);
      await approvalService.startExecution(approvalRequestId, ROUTING_APPROVAL_ACTOR);
      executionStarted = true;

      const now = new Date().toISOString();
      const actorId = Number(req.auth?.userId) || null;
      const existing = await AdminSetting.findByPk(SETTING_KEY);
      previousSetting = existing
        ? { exists: true, settingValue: existing.setting_value, updatedBy: existing.updated_by, updatedAt: existing.updated_at }
        : { exists: false };

      const values = {
        setting_key: SETTING_KEY,
        setting_value: JSON.stringify(routing),
        value_type: "JSON",
        category: "STORAGE",
        updated_by: actorId,
        updated_at: now,
      };

      if (existing) await existing.update(values);
      else {
        await AdminSetting.create(values);
        settingCreated = true;
      }

      storageRuntime.providerManager.updateRoutingConfiguration(routing);
      routingChanged = true;
      await approvalService.completeExecution(approvalRequestId, "SUCCEEDED", ROUTING_APPROVAL_ACTOR);
      executionStarted = false;

      return res.json({ success: true, message: "Approved storage routing configuration saved.", data: routing });
    } catch (error) {
      if (routingChanged && previousRouting) {
        try { storageRuntime.providerManager.updateRoutingConfiguration(previousRouting); }
        catch { /* Preserve the original routing failure. */ }
      }
      if (previousSetting) {
        try {
          if (previousSetting.exists) {
            const existing = await AdminSetting.findByPk(SETTING_KEY);
            if (existing) await existing.update({
              setting_value: previousSetting.settingValue,
              updated_by: previousSetting.updatedBy,
              updated_at: previousSetting.updatedAt,
            });
          } else if (settingCreated && typeof AdminSetting.destroy === "function") {
            await AdminSetting.destroy({ where: { setting_key: SETTING_KEY } });
          }
        } catch { /* Preserve the original routing failure. */ }
      }
      if (executionStarted && approvalRequestId) {
        try { await approvalService.completeExecution(approvalRequestId, "FAILED", ROUTING_APPROVAL_ACTOR); }
        catch { /* Preserve the original routing failure. */ }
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
