import test, { after } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "uaa-notification-tests-"));
process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH = path.join(temporaryDirectory, "test.sqlite");
const {
  initializeGroundingReportSchema,
  processPendingAdminNotificationDeliveries,
  getAdminNotificationPreferences,
  updateAdminNotificationPreference,
  retryFailedAdminNotificationDeliveries,
  getAdminNotificationDeliveryHealth,
  cleanupExpiredReadAdminNotifications,
} = await import("./groundingReportService.js");
const { default: moduleDatabase } = await import("../../../config/database.js");

after(async () => {
  moduleDatabase.close();
  await rm(temporaryDirectory, { recursive: true, force: true });
});

function createTestDatabase() {
  const database = new Database(":memory:");
  database.pragma("foreign_keys = ON");
  database.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users (id) VALUES (1), (2);");
  initializeGroundingReportSchema(database);
  return database;
}

function enqueue(database, eventKey, userId = 1) {
  return database.prepare(`
    INSERT INTO admin_notification_outbox
      (event_key, user_id, notification_type, title, message, metadata_json)
    VALUES (?, ?, 'GROUNDING_REPORT_READY', 'Report ready', 'Your report is ready', '{}')
  `).run(eventKey, userId);
}

test("notification schema initialization is idempotent and event keys are unique", () => {
  const database = createTestDatabase();
  try {
    initializeGroundingReportSchema(database);
    enqueue(database, "report:1");
    assert.throws(() => enqueue(database, "report:1"), /UNIQUE constraint failed/);
    const columns = database.prepare("PRAGMA table_info(admin_notification_outbox)").all().map((column) => column.name);
    assert.ok(columns.includes("suppressed_at"));
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notification_outbox").get().count, 1);
  } finally {
    database.close();
  }
});

test("notification processor delivers a due event exactly once", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    enqueue(database, "report:success");
    const options = { database, recordAuditEvent: (event) => auditEvents.push(event) };
    assert.deepEqual(processPendingAdminNotificationDeliveries(new Date(), options), {
      processed: 1, delivered: 1, failed: 0,
    });
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 1);
    assert.equal(database.prepare("SELECT status, attempts FROM admin_notification_outbox").get().status, "DELIVERED");
    assert.deepEqual(processPendingAdminNotificationDeliveries(new Date(), options), {
      processed: 0, delivered: 0, failed: 0,
    });
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 1);
    assert.ok(auditEvents.some((event) => event.action === "ADMIN_NOTIFICATION_CREATED"));
  } finally {
    database.close();
  }
});

test("disabled notification preference suppresses delivery and records an audit event", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    enqueue(database, "report:suppressed");
    database.prepare(`
      INSERT INTO admin_notification_preferences (user_id, notification_type, is_enabled)
      VALUES (1, 'GROUNDING_REPORT_READY', 0)
    `).run();
    const result = processPendingAdminNotificationDeliveries(new Date(), {
      database, recordAuditEvent: (event) => auditEvents.push(event),
    });
    assert.deepEqual(result, { processed: 1, delivered: 0, failed: 0 });
    const outbox = database.prepare("SELECT status, suppressed_at FROM admin_notification_outbox").get();
    assert.equal(outbox.status, "PENDING");
    assert.ok(outbox.suppressed_at);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 0);
    assert.ok(auditEvents.some((event) => event.action === "ADMIN_NOTIFICATION_SUPPRESSED_BY_PREFERENCE"));
  } finally {
    database.close();
  }
});

test("delivery failure increments attempts and schedules exponential retry", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    enqueue(database, "report:failure");
    database.exec(`
      CREATE TRIGGER reject_notification_insert
      BEFORE INSERT ON admin_notifications
      BEGIN SELECT RAISE(ABORT, 'simulated delivery failure'); END;
    `);
    const result = processPendingAdminNotificationDeliveries(new Date(), {
      database, recordAuditEvent: (event) => auditEvents.push(event),
    });
    assert.deepEqual(result, { processed: 1, delivered: 0, failed: 1 });
    const outbox = database.prepare("SELECT status, attempts, next_attempt_at, last_error FROM admin_notification_outbox").get();
    assert.equal(outbox.status, "FAILED");
    assert.equal(outbox.attempts, 1);
    assert.ok(outbox.next_attempt_at);
    assert.match(outbox.last_error, /simulated delivery failure/);
    assert.ok(auditEvents.some((event) => event.action === "ADMIN_NOTIFICATION_DELIVERY_FAILED" && event.metadata.retryInSeconds === 60));
  } finally {
    database.close();
  }
});


test("notification preferences default to enabled and can be muted or disabled", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    const options = { database, recordAuditEvent: (event) => auditEvents.push(event) };
    assert.equal(getAdminNotificationPreferences(1, database)[0].enabled, true);
    const mutedUntil = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const muted = updateAdminNotificationPreference(1, "GROUNDING_REPORT_READY", {
      enabled: true, mutedUntil,
    }, options);
    assert.equal(muted[0].enabled, true);
    assert.equal(muted[0].mutedUntil, mutedUntil);
    const disabled = updateAdminNotificationPreference(1, "GROUNDING_REPORT_READY", {
      enabled: false,
    }, options);
    assert.equal(disabled[0].enabled, false);
    assert.equal(disabled[0].mutedUntil, null);
    assert.equal(auditEvents.length, 2);
    assert.throws(() => updateAdminNotificationPreference(1, "UNKNOWN", { enabled: true }, options), {
      statusCode: 400,
    });
  } finally {
    database.close();
  }
});

test("manual retry requeues failed events and delivery health reports suppressed separately", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    enqueue(database, "report:retry");
    database.prepare(`
      UPDATE admin_notification_outbox
      SET status = 'FAILED', attempts = 3, last_error = 'temporary failure',
          next_attempt_at = datetime('now', '+1 hour')
      WHERE event_key = 'report:retry'
    `).run();
    enqueue(database, "report:already-suppressed");
    database.prepare(`
      UPDATE admin_notification_outbox SET suppressed_at = CURRENT_TIMESTAMP
      WHERE event_key = 'report:already-suppressed'
    `).run();
    const options = { database, recordAuditEvent: (event) => auditEvents.push(event) };
    assert.deepEqual(getAdminNotificationDeliveryHealth(database).counts, {
      pending: 0, delivered: 0, failed: 1, suppressed: 1,
    });
    assert.deepEqual(retryFailedAdminNotificationDeliveries(1, options), { queued: 1, exhaustedSkipped: 0 });
    const retried = database.prepare("SELECT status, attempts, last_error FROM admin_notification_outbox WHERE event_key = 'report:retry'").get();
    assert.equal(retried.status, "PENDING");
    assert.equal(retried.attempts, 0);
    assert.equal(retried.last_error, null);
    assert.ok(auditEvents.some((event) => event.action === "ADMIN_NOTIFICATION_DELIVERY_RETRY_REQUESTED"));
    assert.equal(database.prepare("SELECT suppressed_at FROM admin_notification_outbox WHERE event_key = 'report:already-suppressed'").get().suppressed_at !== null, true);
  } finally {
    database.close();
  }
});


test("expired mute permits delivery while an active mute suppresses it", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    const now = new Date();
    const activeMuteUntil = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    const expiredMuteUntil = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
    enqueue(database, "report:active-mute", 1);
    enqueue(database, "report:expired-mute", 2);
    database.prepare(`
      INSERT INTO admin_notification_preferences (user_id, notification_type, is_enabled, muted_until)
      VALUES
        (1, 'GROUNDING_REPORT_READY', 1, ?),
        (2, 'GROUNDING_REPORT_READY', 1, ?)
    `).run(activeMuteUntil, expiredMuteUntil);
    const result = processPendingAdminNotificationDeliveries(now, {
      database, recordAuditEvent: (event) => auditEvents.push(event),
    });
    assert.deepEqual(result, { processed: 2, delivered: 1, failed: 0 });
    const active = database.prepare("SELECT suppressed_at FROM admin_notification_outbox WHERE event_key = 'report:active-mute'").get();
    const expired = database.prepare("SELECT status, suppressed_at FROM admin_notification_outbox WHERE event_key = 'report:expired-mute'").get();
    assert.ok(active.suppressed_at);
    assert.equal(expired.status, "DELIVERED");
    assert.equal(expired.suppressed_at, null);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 1);
  } finally {
    database.close();
  }
});

test("delivery stops retrying after the configured maximum attempt count", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    const now = new Date("2026-11-19T12:00:00.000Z");
    enqueue(database, "report:max-attempts");
    database.prepare(`
      UPDATE admin_notification_outbox
      SET attempts = 7, next_attempt_at = '2026-11-19T11:00:00.000Z'
      WHERE event_key = 'report:max-attempts'
    `).run();
    database.exec(`
      CREATE TRIGGER reject_notification_insert
      BEFORE INSERT ON admin_notifications
      BEGIN SELECT RAISE(ABORT, 'persistent delivery failure'); END;
    `);
    const options = { database, recordAuditEvent: (event) => auditEvents.push(event) };
    assert.deepEqual(processPendingAdminNotificationDeliveries(now, options), {
      processed: 1, delivered: 0, failed: 1,
    });
    const exhausted = database.prepare("SELECT status, attempts FROM admin_notification_outbox").get();
    assert.equal(exhausted.status, "FAILED");
    assert.equal(exhausted.attempts, 8);
    assert.deepEqual(processPendingAdminNotificationDeliveries(new Date("2026-11-20T12:00:00.000Z"), options), {
      processed: 0, delivered: 0, failed: 0,
    });
    assert.equal(database.prepare("SELECT attempts FROM admin_notification_outbox").get().attempts, 8);
  } finally {
    database.close();
  }
});

test("notification preference rejects invalid mute expiry without changing saved settings", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    const options = { database, recordAuditEvent: (event) => auditEvents.push(event) };
    assert.throws(() => updateAdminNotificationPreference(1, "GROUNDING_REPORT_READY", {
      enabled: true, mutedUntil: "not-a-date",
    }, options), { statusCode: 400 });
    assert.throws(() => updateAdminNotificationPreference(1, "GROUNDING_REPORT_READY", {
      enabled: true, mutedUntil: new Date(Date.now() + 31 * 24 * 60 * 60 * 1000).toISOString(),
    }, options), { statusCode: 400 });
    assert.equal(getAdminNotificationPreferences(1, database)[0].enabled, true);
    assert.equal(getAdminNotificationPreferences(1, database)[0].mutedUntil, null);
    assert.equal(auditEvents.length, 0);
  } finally {
    database.close();
  }
});


test("retry backoff grows exponentially and is capped at one hour", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    const now = new Date("2026-11-19T12:00:00.000Z");
    database.exec(`
      CREATE TRIGGER reject_notification_insert
      BEFORE INSERT ON admin_notifications
      BEGIN SELECT RAISE(ABORT, 'simulated retry backoff failure'); END;
    `);
    const expectedDelays = [60, 120, 240, 480, 960, 1920, 3600];
    const options = { database, recordAuditEvent: (event) => auditEvents.push(event) };
    for (let previousAttempts = 0; previousAttempts < expectedDelays.length; previousAttempts += 1) {
      const eventKey = `report:backoff:${previousAttempts}`;
      enqueue(database, eventKey);
      database.prepare(`
        UPDATE admin_notification_outbox
        SET attempts = ?, next_attempt_at = '2026-11-19T11:00:00.000Z'
        WHERE event_key = ?
      `).run(previousAttempts, eventKey);
      const result = processPendingAdminNotificationDeliveries(now, { ...options, limit: 1 });
      assert.equal(result.failed, 1);
      const failureEvent = auditEvents.filter((event) =>
        event.action === "ADMIN_NOTIFICATION_DELIVERY_FAILED"
      ).at(-1);
      assert.equal(failureEvent.metadata.retryInSeconds, expectedDelays[previousAttempts]);
      // Keep the just-failed event out of the fixed test-time window so the next
      // iteration exercises the next event rather than retrying the first one.
      database.prepare(`
        UPDATE admin_notification_outbox
        SET next_attempt_at = '2099-01-01T00:00:00.000Z'
        WHERE event_key = ?
      `).run(eventKey);
    }
    const attempts = database.prepare(`
      SELECT attempts FROM admin_notification_outbox
      ORDER BY event_key ASC
    `).all().map((row) => row.attempts);
    assert.deepEqual(attempts, [1, 2, 3, 4, 5, 6, 7]);
  } finally {
    database.close();
  }
});


test("delivery transaction rolls back notification insert when audit recording fails", () => {
  const database = createTestDatabase();
  let auditCalls = 0;
  const auditEvents = [];
  try {
    enqueue(database, "report:audit-rollback");
    const recordAuditEvent = (event) => {
      auditCalls += 1;
      if (auditCalls === 1) throw new Error("simulated audit storage failure");
      auditEvents.push(event);
    };
    const result = processPendingAdminNotificationDeliveries(new Date(), {
      database, recordAuditEvent,
    });
    assert.deepEqual(result, { processed: 1, delivered: 0, failed: 1 });
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 0);
    const outbox = database.prepare("SELECT status, attempts, last_error FROM admin_notification_outbox").get();
    assert.equal(outbox.status, "FAILED");
    assert.equal(outbox.attempts, 1);
    assert.match(outbox.last_error, /simulated audit storage failure/);
    assert.equal(auditCalls, 2);
    assert.equal(auditEvents[0].action, "ADMIN_NOTIFICATION_DELIVERY_FAILED");
  } finally {
    database.close();
  }
});


test("notification processor respects the requested batch limit", () => {
  const database = createTestDatabase();
  try {
    enqueue(database, "report:batch:1");
    enqueue(database, "report:batch:2");
    enqueue(database, "report:batch:3");
    const options = { database, recordAuditEvent: () => {}, limit: 2 };
    assert.deepEqual(processPendingAdminNotificationDeliveries(new Date(), options), {
      processed: 2, delivered: 2, failed: 0,
    });
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 2);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notification_outbox WHERE status = 'PENDING'").get().count, 1);
    assert.deepEqual(processPendingAdminNotificationDeliveries(new Date(), options), {
      processed: 1, delivered: 1, failed: 0,
    });
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM admin_notifications").get().count, 3);
  } finally {
    database.close();
  }
});


test("notification retention removes only read items older than configured retention", () => {
  const database = createTestDatabase();
  const auditEvents = [];
  try {
    database.exec("CREATE TABLE admin_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL);");
    database.prepare("INSERT INTO admin_settings (setting_key, setting_value) VALUES (?, ?)").run("notifications.retention_days", "30");
    database.prepare(`
      INSERT INTO admin_notifications
        (user_id, notification_type, title, message, is_read, created_at, read_at)
      VALUES
        (1, 'GROUNDING_REPORT_READY', 'Old read', 'Expired', 1, '2026-09-01 00:00:00', '2026-09-01 00:00:00'),
        (1, 'GROUNDING_REPORT_READY', 'Recent read', 'Keep', 1, '2026-11-01 00:00:00', '2026-11-01 00:00:00'),
        (1, 'GROUNDING_REPORT_READY', 'Old unread', 'Keep unread', 0, '2026-09-01 00:00:00', NULL)
    `).run();
    const result = cleanupExpiredReadAdminNotifications(new Date("2026-11-19T12:00:00.000Z"), {
      database, recordAuditEvent: (event) => auditEvents.push(event),
    });
    assert.deepEqual(result, { deleted: 1, retentionDays: 30 });
    const remaining = database.prepare("SELECT title FROM admin_notifications ORDER BY title").all().map((row) => row.title);
    assert.deepEqual(remaining, ["Old unread", "Recent read"]);
    assert.equal(auditEvents.length, 1);
    assert.equal(auditEvents[0].action, "ADMIN_NOTIFICATIONS_RETENTION_CLEANUP");
    assert.equal(auditEvents[0].metadata.deletedCount, 1);
  } finally {
    database.close();
  }
});

test("notification retention uses safe default when configured value is invalid", () => {
  const database = createTestDatabase();
  try {
    database.exec("CREATE TABLE admin_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL);");
    database.prepare("INSERT INTO admin_settings (setting_key, setting_value) VALUES (?, ?)").run("notifications.retention_days", "0");
    const result = cleanupExpiredReadAdminNotifications(new Date("2026-11-19T12:00:00.000Z"), {
      database, recordAuditEvent: () => {},
    });
    assert.equal(result.retentionDays, 90);
    assert.equal(result.deleted, 0);
  } finally {
    database.close();
  }
});
