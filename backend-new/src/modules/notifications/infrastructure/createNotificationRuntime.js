import { createSequelizeNotificationRepository } from "./sequelizeNotificationRepository.js";
import { createNotificationService } from "../application/notificationService.js";
import { createAdminNotificationsController } from "../api/createAdminNotificationsController.js";
import { createAdminNotificationsRouter } from "../api/createAdminNotificationsRouter.js";

export function createNotificationRuntime({ models, authenticate } = {}) {
  const supabaseModels = models?.supabase;
  if (!supabaseModels?.AdminNotification || !supabaseModels?.AuditLog || !supabaseModels?.AdminNotificationPreference || typeof authenticate !== "function") {
    throw new TypeError("Registered Supabase notification/audit models and authentication middleware are required.");
  }
  const repository = createSequelizeNotificationRepository({
    AdminNotification: supabaseModels.AdminNotification,
    AuditLog: supabaseModels.AuditLog,
    AdminNotificationPreference: supabaseModels.AdminNotificationPreference,
  });
  const service = createNotificationService({ repository });
  const controller = createAdminNotificationsController({ notificationService: service });
  const router = createAdminNotificationsRouter({ authenticate, controller });
  return Object.freeze({ repository, service, controller, router });
}
