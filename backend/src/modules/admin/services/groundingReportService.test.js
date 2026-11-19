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
    assert.deepEqual(retryFailedAdminNotificationDeliveries(1, options), { queued: 1 });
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
