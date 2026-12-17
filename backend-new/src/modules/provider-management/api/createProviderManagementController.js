import {
  PROVIDER_MANAGEMENT_MODULES,
  getProviderManagementModule,
} from "../domain/providerManagementModules.js";

export function createProviderManagementController({ usageTelemetry = null } = {}) {
  return Object.freeze({
    async getUsageSummary(req, res) {
      if (!usageTelemetry || typeof usageTelemetry.getSummary !== "function") {
        return res.status(503).json({
          success: false,
          code: "PROVIDER_USAGE_TELEMETRY_UNAVAILABLE",
          message: "Provider usage telemetry is currently unavailable.",
        });
      }
      const requestedDays = req.query?.days == null ? 30 : Number(req.query.days);
      if (!Number.isInteger(requestedDays) || requestedDays < 1 || requestedDays > 90) {
        return res.status(400).json({
          success: false,
          code: "PROVIDER_USAGE_INVALID_RANGE",
          message: "days must be an integer between 1 and 90.",
        });
      }
      const summary = await usageTelemetry.getSummary({ days: requestedDays });
      return res.status(200).json({ success: true, data: summary });
    },

    listModules(_req, res) {
      return res.status(200).json({
        success: true,
        data: PROVIDER_MANAGEMENT_MODULES,
        meta: { total: PROVIDER_MANAGEMENT_MODULES.length },
      });
    },

    getModule(req, res) {
      const module = getProviderManagementModule(String(req.params.moduleId || ""));
      if (!module) {
        return res.status(404).json({
          success: false,
          code: "PROVIDER_MANAGEMENT_MODULE_NOT_FOUND",
          message: "The requested Provider Management module was not found.",
        });
      }
      return res.status(200).json({ success: true, data: module });
    },
  });
}
