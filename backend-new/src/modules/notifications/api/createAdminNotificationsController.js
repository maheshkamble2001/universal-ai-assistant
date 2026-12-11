function positiveInteger(value, fallback, max) {
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

export function createAdminNotificationsController({ notificationService } = {}) {
  if (!notificationService) throw new TypeError("A notification service is required.");
  return Object.freeze({
    async deliveryHealth(_req, res, next) {
      try {
        const result = await notificationService.getDeliveryHealth();
        return res.status(200).json({ success: true, data: result });
      } catch (error) { return next(error); }
    },

    async listPreferences(req, res, next) {
      try {
        const data = await notificationService.listPreferences({ userId: req.auth.userId });
        return res.status(200).json({ success: true, data });
      } catch (error) { return next(error); }
    },

    async updatePreference(req, res, next) {
      try {
        const notificationType = typeof req.params.notificationType === "string" ? req.params.notificationType.trim().slice(0, 100) : "";
        if (!notificationType) return res.status(400).json({ success: false, message: "Notification type is required." });
        if (typeof req.body?.enabled !== "boolean") return res.status(400).json({ success: false, message: "enabled must be a boolean." });
        const mutedUntil = req.body?.mutedUntil ?? null;
        if (mutedUntil !== null && (typeof mutedUntil !== "string" || Number.isNaN(Date.parse(mutedUntil)))) {
          return res.status(400).json({ success: false, message: "mutedUntil must be a valid date string or null." });
        }
        const data = await notificationService.updatePreference({
          userId: req.auth.userId, notificationType, enabled: req.body.enabled, mutedUntil,
        });
        return res.status(200).json({ success: true, message: "Notification preference saved.", data });
      } catch (error) { return next(error); }
    },

    async list(req, res, next) {
      try {
        const page = positiveInteger(req.query.page, 1, 1000000);
        const pageSize = positiveInteger(req.query.pageSize ?? req.query.limit, 10, 100);
        const status = ["all", "unread", "read"].includes(req.query.status) ? req.query.status : "all";
        const type = typeof req.query.type === "string" ? req.query.type.trim().slice(0, 100) : "all";
        const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
        const result = await notificationService.listNotifications({
          userId: req.auth.userId, page, pageSize, status, type, search,
        });
        return res.status(200).json({
          success: true,
          data: {
            items: result.items, page, pageSize, total: result.total,
            totalPages: Math.ceil(result.total / pageSize), unreadCount: result.unreadCount,
          },
        });
      } catch (error) { return next(error); }
    },

    async recoveryHistory(req, res, next) {
      try {
        const page = positiveInteger(req.query.page, 1, 1000000);
        const limit = positiveInteger(req.query.limit, 10, 100);
        const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
        const result = await notificationService.listRecoveryHistory({ page, limit, search });
        const totalPages = Math.ceil(result.total / limit);
        const currentPage = totalPages ? Math.min(page, totalPages) : 1;
        const items = currentPage === page ? result.items :
          (await notificationService.listRecoveryHistory({ page: currentPage, limit, search })).items;
        return res.status(200).json({
          success: true, data: items,
          pagination: {
            page: currentPage, limit, totalPages, totalRecords: result.total,
            hasNextPage: currentPage < totalPages,
            hasPreviousPage: currentPage > 1 && totalPages > 0,
          },
        });
      } catch (error) { return next(error); }
    },
  });
}
