import { createUserSettingsService } from "../application/createUserSettingsService.js";
import { createUserSettingsRouter } from "../api/createUserSettingsRouter.js";

export function createUserSettingsRuntime({ models, authenticate } = {}) {
  if (!models?.UserSetting || !models?.UserSettingHistory) {
    throw new TypeError("Supabase user settings models are required.");
  }
  if (typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware is required.");
  }

  const userSettingsService = createUserSettingsService({ models });
  const router = createUserSettingsRouter({ authenticate, userSettingsService });

  return Object.freeze({ router, service: userSettingsService });
}
