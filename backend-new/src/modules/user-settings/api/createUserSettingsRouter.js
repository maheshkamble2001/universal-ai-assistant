import { Router } from "express";

function respondError(res, error) {
  const status = Number(error?.statusCode);
  return res.status(status >= 400 && status <= 599 ? status : 500).json({
    success: false,
    code: error?.code || "USER_SETTINGS_REQUEST_FAILED",
    message: error?.message || "User settings request failed.",
  });
}

export function createUserSettingsRouter({ authenticate, userSettingsService } = {}) {
  if (typeof authenticate !== "function" || !userSettingsService) throw new TypeError("User settings router dependencies are required.");
  const router = Router();

  router.get("/", authenticate, async (req, res) => {
    try {
      const data = await userSettingsService.get(req.auth.userId);
      return res.status(200).json({ success: true, message: "Personal settings retrieved.", data });
    } catch (error) { return respondError(res, error); }
  });

  router.patch("/", authenticate, async (req, res) => {
    try {
      const result = await userSettingsService.update(req.auth.userId, req.body?.preferences);
      return res.status(200).json({
        success: true,
        message: result.changedKeys.length ? "Personal settings saved." : "No preference changes detected.",
        data: result,
      });
    } catch (error) { return respondError(res, error); }
  });

  router.get("/history", authenticate, async (req, res) => {
    try {
      const data = await userSettingsService.history(req.auth.userId, req.query.limit);
      return res.status(200).json({ success: true, message: "Personal configuration history retrieved.", data });
    } catch (error) { return respondError(res, error); }
  });

  return router;
}
