import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
await mkdir(path.resolve(currentDirectory, "../../../../data"), { recursive: true });
const {
  initializeGroundingReportSchema,
  processPendingAdminNotificationDeliveries,
} = await import("./groundingReportService.js");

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
