function respondError(res, error) {
  const status = Number(error?.statusCode);
  return res.status(status >= 400 && status <= 599 ? status : 500).json({
    success: false,
    code: error?.code || "USER_SETTINGS_REQUEST_FAILED",
    message: error?.message || "User settings request failed.",
  });
}

function authenticatedUserId(req) {
  const userId = Number(req.auth?.userId);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw Object.assign(new Error("Authentication is required."), {
      code: "AUTH_REQUIRED",
      statusCode: 401,
    });
  }
  return userId;
}

export function createUserSettingsController({ userSettingsService } = {}) {
  if (!userSettingsService) throw new TypeError("User settings service is required.");

  return Object.freeze({
    get: async (req, res) => {
      try {
        const data = await userSettingsService.get(authenticatedUserId(req));
        return res.status(200).json({ success: true, message: "Personal settings retrieved.", data });
      } catch (error) {
        return respondError(res, error);
      }
    },

    update: async (req, res) => {
      try {
        const result = await userSettingsService.update(authenticatedUserId(req), req.body?.preferences);
        return res.status(200).json({
          success: true,
          message: result.changedKeys.length ? "Personal settings saved." : "No preference changes detected.",
          data: result,
        });
      } catch (error) {
        return respondError(res, error);
      }
    },

    history: async (req, res) => {
      try {
        const data = await userSettingsService.history(authenticatedUserId(req), req.query?.limit);
        return res.status(200).json({ success: true, message: "Personal configuration history retrieved.", data });
      } catch (error) {
        return respondError(res, error);
      }
    },
  });
}
