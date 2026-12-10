import {
  PROVIDER_MANAGEMENT_MODULES,
  getProviderManagementModule,
} from "../domain/providerManagementModules.js";

export function createProviderManagementController() {
  return Object.freeze({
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
