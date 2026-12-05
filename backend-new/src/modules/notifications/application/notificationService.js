export function createNotificationService({ repository } = {}) {
  if (!repository?.listNotifications || !repository?.listRecoveryHistory) throw new TypeError("A notification repository is required.");
  return Object.freeze({ listNotifications: options => repository.listNotifications(options), listRecoveryHistory: options => repository.listRecoveryHistory(options) });
}
