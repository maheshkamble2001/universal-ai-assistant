import test from "node:test";
import assert from "node:assert/strict";
import { createAdminNotificationsController } from "../../../../src/modules/notifications/api/createAdminNotificationsController.js";

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test("notifications listing scopes to authenticated user and returns frontend contract", async () => {
  let received;
  const controller = createAdminNotificationsController({ notificationService: {
    async listNotifications(options) { received = options; return { items: [{ id: 1 }], total: 1, unreadCount: 1 }; },
  } });
  const res = response();
  await controller.list({ auth: { userId: 7 }, query: {} }, res, error => { throw error; });
  assert.deepEqual(received, { userId: 7, page: 1, pageSize: 10, status: "all", type: "all", search: "" });
  assert.deepEqual(res.body.data.items, [{ id: 1 }]);
  assert.equal(res.body.data.unreadCount, 1);
});

test("notifications listing bounds query filters", async () => {
  let received;
  const controller = createAdminNotificationsController({ notificationService: {
    async listNotifications(options) { received = options; return { items: [], total: 0, unreadCount: 0 }; },
  } });
  await controller.list({ auth: { userId: 7 }, query: { page: "-1", pageSize: "500", status: "bad", type: "x".repeat(120), search: " term " } }, response(), error => { throw error; });
  assert.equal(received.page, 1);
  assert.equal(received.pageSize, 100);
  assert.equal(received.status, "all");
  assert.equal(received.type.length, 100);
  assert.equal(received.search, "term");
});

test("recovery history returns frontend pagination shape and clamps excessive page", async () => {
  const calls = [];
  const controller = createAdminNotificationsController({ notificationService: {
    async listRecoveryHistory(options) { calls.push(options); return { items: [{ id: options.page }], total: 6 }; },
  } });
  const res = response();
  await controller.recoveryHistory({ query: { page: "99", limit: "5", search: "ops" } }, res, error => { throw error; });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].page, 2);
  assert.deepEqual(res.body.pagination, { page: 2, limit: 5, totalPages: 2, totalRecords: 6, hasNextPage: false, hasPreviousPage: true });
});

test("repository errors are forwarded to Express error handler", async () => {
  const controller = createAdminNotificationsController({ notificationService: {
    async listNotifications() { throw new Error("database unavailable"); },
    async listRecoveryHistory() { throw new Error("database unavailable"); },
  } });
  const errors = [];
  await controller.list({ auth: { userId: 1 }, query: {} }, response(), error => errors.push(error.message));
  await controller.recoveryHistory({ query: {} }, response(), error => errors.push(error.message));
  assert.deepEqual(errors, ["database unavailable", "database unavailable"]);
});


test("delivery health reports unavailable tracking without inventing zero counts", async () => {
  const controller = createAdminNotificationsController({ notificationService: {
    async getDeliveryHealth() {
      return {
        available: false,
        status: "NOT_CONFIGURED",
        code: "NOTIFICATION_DELIVERY_TRACKING_NOT_CONFIGURED",
        message: "No delivery tracking source is configured.",
        trackingSource: null,
      };
    },
  } });
  const res = response();
  await controller.deliveryHealth({}, res, error => { throw error; });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.available, false);
  assert.equal(res.body.data.status, "NOT_CONFIGURED");
  assert.equal("counts" in res.body.data, false);
});


test("notification preferences are scoped to the authenticated user", async () => {
  let received;
  const controller = createAdminNotificationsController({ notificationService: {
    async listPreferences(options) {
      received = options;
      return [{ notificationType: "SECURITY", enabled: true, mutedUntil: null }];
    },
  } });
  const res = response();
  await controller.listPreferences({ auth: { userId: 23 } }, res, error => { throw error; });
  assert.deepEqual(received, { userId: 23 });
  assert.equal(res.body.success, true);
  assert.equal(res.body.data[0].notificationType, "SECURITY");
});

test("notification preference update validates input and persists for authenticated user", async () => {
  let received;
  const controller = createAdminNotificationsController({ notificationService: {
    async updatePreference(options) {
      received = options;
      return [{ notificationType: "SECURITY", enabled: false, mutedUntil: null }];
    },
  } });
  const res = response();
  await controller.updatePreference({
    auth: { userId: 23 },
    params: { notificationType: "SECURITY" },
    body: { enabled: false, mutedUntil: null },
  }, res, error => { throw error; });
  assert.deepEqual(received, {
    userId: 23, notificationType: "SECURITY", enabled: false, mutedUntil: null,
  });
  assert.equal(res.body.success, true);
  assert.equal(res.body.data[0].enabled, false);
});

test("notification preference update rejects invalid enabled and mutedUntil values", async () => {
  const controller = createAdminNotificationsController({ notificationService: {
    async updatePreference() { throw new Error("Should not be called."); },
  } });
  const invalidEnabled = response();
  await controller.updatePreference({
    auth: { userId: 23 }, params: { notificationType: "SECURITY" }, body: { enabled: "false" },
  }, invalidEnabled, error => { throw error; });
  assert.equal(invalidEnabled.statusCode, 400);

  const invalidDate = response();
  await controller.updatePreference({
    auth: { userId: 23 }, params: { notificationType: "SECURITY" }, body: { enabled: true, mutedUntil: "not-a-date" },
  }, invalidDate, error => { throw error; });
  assert.equal(invalidDate.statusCode, 400);
});
