import { registerNotificationModels } from "./registerNotificationModels.js";
import { createSequelizeNotificationRepository } from "./sequelizeNotificationRepository.js";
import { createNotificationService } from "../application/notificationService.js";
import { createAdminNotificationsController } from "../api/createAdminNotificationsController.js";
import { createAdminNotificationsRouter } from "../api/createAdminNotificationsRouter.js";

export function createNotificationRuntime({ supabase, authenticate } = {}) {
  if (!supabase || typeof authenticate !== "function") throw new TypeError("Supabase and authentication middleware are required.");
  const models = registerNotificationModels(supabase);
  const repository = createSequelizeNotificationRepository(models);
  const service = createNotificationService({ repository });
  const controller = createAdminNotificationsController({ notificationService: service });
  const router = createAdminNotificationsRouter({ authenticate, controller });
  return Object.freeze({ models, repository, service, controller, router });
}
