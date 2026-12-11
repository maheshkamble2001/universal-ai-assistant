export function createNotificationService({ repository } = {}) {
  if (!repository?.listNotifications || !repository?.listRecoveryHistory || !repository?.listPreferences || !repository?.updatePreference) throw new TypeError("A notification repository is required.");
  return Object.freeze({
    listNotifications: options => repository.listNotifications(options),
    listRecoveryHistory: options => repository.listRecoveryHistory(options),
    listPreferences: options => repository.listPreferences(options),
    updatePreference: options => repository.updatePreference(options),
    async getDeliveryHealth() {
      return {
        available: false,
        status: "NOT_CONFIGURED",
        code: "NOTIFICATION_DELIVERY_TRACKING_NOT_CONFIGURED",
        message: "In-app notifications are stored, but no delivery queue or delivery-status table is currently configured. Delivery counts and retry actions cannot be reported safely.",
        trackingSource: null,
      };
    },
  });
}
