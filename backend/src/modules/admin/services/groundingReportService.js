import db from "../../../config/database.js";
import { recordAuditEvent } from "./auditLogService.js";

const ACTIONS = [
  "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED",
  "KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED",
  "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED",
];

export function initializeGroundingReportSchema(database = db) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS grounding_report_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
      frequency TEXT NOT NULL CHECK(frequency IN ('DAILY', 'WEEKLY', 'MONTHLY')),
      run_at_utc TEXT NOT NULL,
      day_of_week INTEGER,
      day_of_month INTEGER,
      is_enabled INTEGER NOT NULL DEFAULT 1 CHECK(is_enabled IN (0, 1)),
      next_run_at TEXT NOT NULL,
      last_run_at TEXT,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_grounding_report_schedules_due
      ON grounding_report_schedules(is_enabled, next_run_at);
    CREATE TABLE IF NOT EXISTS grounding_report_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER NOT NULL,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      report_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(schedule_id) REFERENCES grounding_report_schedules(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_grounding_report_runs_schedule
      ON grounding_report_runs(schedule_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      notification_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      read_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_admin_notifications_user
      ON admin_notifications(user_id, is_read, created_at DESC);
    CREATE TABLE IF NOT EXISTS admin_notification_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_key TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      notification_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'DELIVERED', 'FAILED')),
      attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      delivered_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_admin_notification_outbox_due
      ON admin_notification_outbox(status, next_attempt_at, attempts);
    CREATE TABLE IF NOT EXISTS admin_notification_preferences (
      user_id INTEGER NOT NULL,
      notification_type TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1 CHECK(is_enabled IN (0, 1)),
      muted_until TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(user_id, notification_type),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  const outboxColumns = database.prepare("PRAGMA table_info(admin_notification_outbox)").all();
  if (!outboxColumns.some((column) => column.name === "suppressed_at")) {
    database.exec("ALTER TABLE admin_notification_outbox ADD COLUMN suppressed_at TEXT");
  }
  const scheduleColumns = database.prepare("PRAGMA table_info(grounding_report_schedules)").all();
  if (!scheduleColumns.some((column) => column.name === "notify_in_app")) {
    database.exec("ALTER TABLE grounding_report_schedules ADD COLUMN notify_in_app INTEGER NOT NULL DEFAULT 1 CHECK(notify_in_app IN (0, 1))");
  }
}

function nextRunDate(schedule, after = new Date()) {
  const [hour, minute] = schedule.runAtUtc.split(":").map(Number);
  const candidate = new Date(after);
  candidate.setUTCHours(hour, minute, 0, 0);
  if (candidate <= after) candidate.setUTCDate(candidate.getUTCDate() + 1);
  if (schedule.frequency === "WEEKLY") {
    const delta = (schedule.dayOfWeek - candidate.getUTCDay() + 7) % 7;
    candidate.setUTCDate(candidate.getUTCDate() + delta);
    if (candidate <= after) candidate.setUTCDate(candidate.getUTCDate() + 7);
  } else if (schedule.frequency === "MONTHLY") {
    candidate.setUTCDate(Math.min(schedule.dayOfMonth, 28));
    if (candidate <= after) candidate.setUTCMonth(candidate.getUTCMonth() + 1, Math.min(schedule.dayOfMonth, 28));
  }
  return candidate.toISOString();
}

function parseSchedule(row) {
  return {
    id: row.id, name: row.name, frequency: row.frequency, runAtUtc: row.run_at_utc,
    dayOfWeek: row.day_of_week, dayOfMonth: row.day_of_month,
    isEnabled: Boolean(row.is_enabled), notifyInApp: row.notify_in_app === undefined ? true : Boolean(row.notify_in_app), nextRunAt: row.next_run_at,
    lastRunAt: row.last_run_at, createdAt: row.created_at,
  };
}

export function createGroundingReportSchedule(input, actorUserId) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const frequency = input.frequency;
  const runAtUtc = input.runAtUtc;
  const dayOfWeek = input.dayOfWeek === undefined ? null : Number(input.dayOfWeek);
  const dayOfMonth = input.dayOfMonth === undefined ? null : Number(input.dayOfMonth);
  const notifyInApp = input.notifyInApp === undefined ? true : input.notifyInApp;
  if (name.length < 2 || name.length > 100 ||
      !["DAILY", "WEEKLY", "MONTHLY"].includes(frequency) ||
      typeof runAtUtc !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(runAtUtc) ||
      (frequency === "WEEKLY" && (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6)) ||
      (frequency === "MONTHLY" && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 28)) ||
      typeof notifyInApp !== "boolean") {
    const error = new Error("Provide a valid name, frequency, UTC time, and required calendar day.");
    error.statusCode = 400;
    throw error;
  }
  const scheduleCount = db.prepare("SELECT COUNT(*) AS total FROM grounding_report_schedules").get().total;
  if (scheduleCount >= 20) {
    const error = new Error("The maximum of 20 grounding report schedules has been reached.");
    error.statusCode = 400;
    throw error;
  }
  const nextRunAt = nextRunDate({ frequency, runAtUtc, dayOfWeek, dayOfMonth });
  const result = db.prepare(`
    INSERT INTO grounding_report_schedules
      (name, frequency, run_at_utc, day_of_week, day_of_month, next_run_at, created_by, notify_in_app)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, frequency, runAtUtc, frequency === "WEEKLY" ? dayOfWeek : null,
    frequency === "MONTHLY" ? dayOfMonth : null, nextRunAt, actorUserId, notifyInApp ? 1 : 0);
  recordAuditEvent({ actorUserId, action: "GROUNDING_REPORT_SCHEDULE_CREATED",
    entityType: "GROUNDING_REPORT_SCHEDULE", entityId: String(result.lastInsertRowid),
    metadata: { frequency, runAtUtc } });
  return parseSchedule(db.prepare("SELECT * FROM grounding_report_schedules WHERE id = ?").get(result.lastInsertRowid));
}

export function listGroundingReportSchedules() {
  return db.prepare("SELECT * FROM grounding_report_schedules ORDER BY id DESC").all().map(parseSchedule);
}

export function setGroundingReportScheduleEnabled(id, enabled, actorUserId) {
  const result = db.prepare(`
    UPDATE grounding_report_schedules
    SET is_enabled = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(enabled ? 1 : 0, id);
  if (!result.changes) return null;
  recordAuditEvent({ actorUserId, action: enabled ? "GROUNDING_REPORT_SCHEDULE_ENABLED" : "GROUNDING_REPORT_SCHEDULE_PAUSED",
    entityType: "GROUNDING_REPORT_SCHEDULE", entityId: String(id), metadata: {} });
  return parseSchedule(db.prepare("SELECT * FROM grounding_report_schedules WHERE id = ?").get(id));
}

export function setGroundingReportNotificationPreference(scheduleId, enabled, actorUserId) {
  const result = db.prepare(`
    UPDATE grounding_report_schedules
    SET notify_in_app = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(enabled ? 1 : 0, scheduleId);
  if (!result.changes) return null;
  recordAuditEvent({ actorUserId, action: enabled ? "GROUNDING_REPORT_NOTIFICATIONS_ENABLED" : "GROUNDING_REPORT_NOTIFICATIONS_DISABLED",
    entityType: "GROUNDING_REPORT_SCHEDULE", entityId: String(scheduleId), metadata: {} });
  return parseSchedule(db.prepare("SELECT * FROM grounding_report_schedules WHERE id = ?").get(scheduleId));
}

const ADMIN_NOTIFICATION_TYPES = [
  { type: "GROUNDING_REPORT_READY", label: "Scheduled grounding reports" },
];

export function getAdminNotificationPreferences(userId, database = db) {
  const rows = database.prepare(`
    SELECT notification_type, is_enabled, muted_until, updated_at
    FROM admin_notification_preferences WHERE user_id = ?
  `).all(userId);
  const byType = new Map(rows.map((row) => [row.notification_type, row]));
  return ADMIN_NOTIFICATION_TYPES.map((item) => {
    const row = byType.get(item.type);
    return {
      notificationType: item.type,
      label: item.label,
      enabled: row ? Boolean(row.is_enabled) : true,
      mutedUntil: row?.muted_until || null,
      updatedAt: row?.updated_at || null,
    };
  });
}

export function updateAdminNotificationPreference(userId, notificationType, input = {}, options = {}) {
  const database = options.database || db;
  const audit = options.recordAuditEvent || recordAuditEvent;
  if (!ADMIN_NOTIFICATION_TYPES.some((item) => item.type === notificationType)) {
    const error = new Error("Unsupported notification type.");
    error.statusCode = 400;
    throw error;
  }
  if (typeof input.enabled !== "boolean") {
    const error = new Error("Notification enabled must be a boolean.");
    error.statusCode = 400;
    throw error;
  }
  let mutedUntil = null;
  if (input.mutedUntil !== undefined && input.mutedUntil !== null && input.mutedUntil !== "") {
    const parsed = new Date(input.mutedUntil);
    const now = Date.now();
    if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= now || parsed.getTime() > now + 30 * 24 * 60 * 60 * 1000) {
      const error = new Error("Mute expiry must be a future date within 30 days.");
      error.statusCode = 400;
      throw error;
    }
    mutedUntil = parsed.toISOString();
  }
  database.prepare(`
    INSERT INTO admin_notification_preferences (user_id, notification_type, is_enabled, muted_until)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, notification_type) DO UPDATE SET
      is_enabled = excluded.is_enabled,
      muted_until = excluded.muted_until,
      updated_at = CURRENT_TIMESTAMP
  `).run(userId, notificationType, input.enabled ? 1 : 0, mutedUntil);
  audit({ actorUserId: userId, action: "ADMIN_NOTIFICATION_PREFERENCE_UPDATED",
    entityType: "ADMIN_NOTIFICATION_PREFERENCE", entityId: notificationType,
    metadata: { enabled: input.enabled, mutedUntil } });
  return getAdminNotificationPreferences(userId, database);
}

function isNotificationAllowed(userId, notificationType, now = new Date(), database = db) {
  const preference = database.prepare(`
    SELECT is_enabled, muted_until FROM admin_notification_preferences
    WHERE user_id = ? AND notification_type = ?
  `).get(userId, notificationType);
  if (!preference) return true;
  if (!preference.is_enabled) return false;
  return !preference.muted_until || new Date(preference.muted_until).getTime() <= now.getTime();
}

export function processPendingAdminNotificationDeliveries(now = new Date(), options = {}) {
  const database = options.database || db;
  const audit = options.recordAuditEvent || recordAuditEvent;
  const maxAttempts = 8;
  const batchSize = Math.max(1, Math.min(50, Number(options.limit) || 20));
  const due = database.prepare(`
    SELECT id FROM admin_notification_outbox
    WHERE status IN ('PENDING', 'FAILED')
      AND suppressed_at IS NULL
      AND attempts < ?
      AND next_attempt_at <= ?
    ORDER BY id ASC LIMIT ?
  `).all(maxAttempts, now.toISOString(), batchSize);
  let delivered = 0;
  let failed = 0;

  for (const item of due) {
    try {
      const deliveredResult = database.transaction(() => {
        const event = database.prepare("SELECT * FROM admin_notification_outbox WHERE id = ?").get(item.id);
        if (!event || event.status === "DELIVERED" || event.attempts >= maxAttempts || event.suppressed_at) return false;
        if (!isNotificationAllowed(event.user_id, event.notification_type, now, database)) {
          database.prepare("UPDATE admin_notification_outbox SET suppressed_at = CURRENT_TIMESTAMP WHERE id = ?").run(event.id);
          audit({ actorUserId: null, action: "ADMIN_NOTIFICATION_SUPPRESSED_BY_PREFERENCE",
            entityType: "ADMIN_NOTIFICATION_PREFERENCE", entityId: event.notification_type,
            metadata: { recipientUserId: event.user_id, outboxId: event.id, eventKey: event.event_key } });
          return false;
        }
        const result = database.prepare(`
          INSERT INTO admin_notifications
            (user_id, notification_type, title, message, metadata_json)
          VALUES (?, ?, ?, ?, ?)
        `).run(event.user_id, event.notification_type, event.title, event.message, event.metadata_json);
        database.prepare(`
          UPDATE admin_notification_outbox
          SET status = 'DELIVERED', attempts = attempts + 1,
              delivered_at = CURRENT_TIMESTAMP, last_error = NULL
          WHERE id = ? AND status != 'DELIVERED'
        `).run(event.id);
        audit({ actorUserId: null, action: "ADMIN_NOTIFICATION_CREATED",
          entityType: "ADMIN_NOTIFICATION", entityId: String(result.lastInsertRowid),
          metadata: { notificationType: event.notification_type, recipientUserId: event.user_id,
            outboxId: event.id, eventKey: event.event_key } });
        database.prepare(`
          DELETE FROM admin_notifications
          WHERE user_id = ? AND id NOT IN (
            SELECT id FROM admin_notifications WHERE user_id = ? ORDER BY id DESC LIMIT 200
          )
        `).run(event.user_id, event.user_id);
        return true;
      }).immediate();
      if (deliveredResult) delivered += 1;
    } catch (error) {
      const safeError = String(error?.message || "Notification delivery failed").slice(0, 300);
      const failure = database.transaction(() => {
        const current = database.prepare(
          "SELECT attempts, status, suppressed_at FROM admin_notification_outbox WHERE id = ?"
        ).get(item.id);
        if (!current || current.status === "DELIVERED" || current.suppressed_at ||
            current.attempts >= maxAttempts) {
          return null;
        }
        const attempts = Number(current.attempts || 0) + 1;
        const delaySeconds = Math.min(3600, 60 * (2 ** Math.min(attempts - 1, 6)));
        const result = database.prepare(`
          UPDATE admin_notification_outbox
          SET status = 'FAILED', attempts = ?, next_attempt_at = datetime('now', '+' || ? || ' seconds'),
              last_error = ?
          WHERE id = ? AND status != 'DELIVERED' AND suppressed_at IS NULL AND attempts < ?
        `).run(attempts, delaySeconds, safeError, item.id, maxAttempts);
        return result.changes ? { attempts, delaySeconds } : null;
      }).immediate();

      if (failure) {
        try {
          audit({ actorUserId: null, action: "ADMIN_NOTIFICATION_DELIVERY_FAILED",
            entityType: "ADMIN_NOTIFICATION_OUTBOX", entityId: String(item.id),
            metadata: { attempts: failure.attempts, retryInSeconds: failure.delaySeconds, error: safeError } });
        } catch (auditError) {
          console.error("Failed to record notification delivery failure audit event:", auditError);
        }
        failed += 1;
      }
    }
  }
  return { processed: due.length, delivered, failed };
}

export function getAdminNotificationDeliveryHealth(database = db) {
  const rows = database.prepare(`
    SELECT
      CASE WHEN suppressed_at IS NOT NULL THEN 'SUPPRESSED' ELSE status END AS effective_status,
      COUNT(*) AS count
    FROM admin_notification_outbox
    GROUP BY effective_status
  `).all();
  const counts = { pending: 0, delivered: 0, failed: 0, suppressed: 0 };
  for (const row of rows) counts[row.effective_status.toLowerCase()] = Number(row.count);
  const failedItems = database.prepare(`
    SELECT id, event_key, notification_type, attempts, next_attempt_at, last_error, created_at
    FROM admin_notification_outbox
    WHERE status = 'FAILED' AND suppressed_at IS NULL
    ORDER BY id DESC LIMIT 10
  `).all();
  const exhaustedItems = database.prepare(`
    SELECT id, event_key, notification_type, attempts, last_error, created_at
    FROM admin_notification_outbox
    WHERE status = 'FAILED' AND suppressed_at IS NULL AND attempts >= 8
    ORDER BY id DESC LIMIT 10
  `).all();
  const backlog = database.prepare(`
    SELECT
      SUM(CASE WHEN status = 'PENDING' AND next_attempt_at <= CURRENT_TIMESTAMP
        THEN 1 ELSE 0 END) AS duePending,
      SUM(CASE WHEN status = 'FAILED' AND suppressed_at IS NULL AND attempts < 8
        THEN 1 ELSE 0 END) AS retryableFailed,
      SUM(CASE WHEN status = 'FAILED' AND suppressed_at IS NULL AND attempts >= 8
        THEN 1 ELSE 0 END) AS exhausted,
      MIN(CASE WHEN status IN ('PENDING', 'FAILED') AND suppressed_at IS NULL
        THEN created_at ELSE NULL END) AS oldestOutstandingAt
    FROM admin_notification_outbox
  `).get();

  const activity = database.prepare(`
    SELECT
      SUM(CASE WHEN status = 'DELIVERED'
        AND delivered_at >= datetime('now', '-24 hours') THEN 1 ELSE 0 END) AS deliveredLast24Hours,
      SUM(CASE WHEN status = 'FAILED'
        AND suppressed_at IS NULL
        AND created_at >= datetime('now', '-24 hours') THEN 1 ELSE 0 END) AS failedLast24Hours,
      SUM(CASE WHEN suppressed_at IS NOT NULL
        AND suppressed_at >= datetime('now', '-24 hours') THEN 1 ELSE 0 END) AS suppressedLast24Hours,
      SUM(CASE WHEN status = 'DELIVERED'
        AND delivered_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS deliveredLast7Days,
      SUM(CASE WHEN status = 'FAILED'
        AND suppressed_at IS NULL
        AND created_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS failedLast7Days,
      SUM(CASE WHEN suppressed_at IS NOT NULL
        AND suppressed_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS suppressedLast7Days,
      AVG(CASE WHEN status = 'DELIVERED'
        AND delivered_at >= datetime('now', '-7 days') THEN attempts ELSE NULL END) AS averageAttemptsForDeliveryLast7Days,
      MAX(delivered_at) AS latestDeliveryAt,
      MAX(CASE WHEN status = 'FAILED' AND suppressed_at IS NULL THEN created_at ELSE NULL END) AS latestFailureAt
    FROM admin_notification_outbox
  `).get();

  const duePending = Number(backlog?.duePending || 0);
  const retryableFailed = Number(backlog?.retryableFailed || 0);
  const exhausted = Number(backlog?.exhausted || 0);
  const oldestOutstandingAt = backlog?.oldestOutstandingAt || null;
  const oldestOutstandingAgeMinutes = oldestOutstandingAt
    ? Math.max(0, Math.floor((Date.now() - new Date(oldestOutstandingAt.replace(" ", "T") + "Z").getTime()) / 60000))
    : null;
  const alerts = [];
  if (exhausted > 0) {
    alerts.push({ code: "EXHAUSTED_DELIVERIES", severity: "critical",
      message: `${exhausted} notification delivery item(s) exhausted automatic retries and require manual recovery.` });
  }
  if (duePending >= 50) {
    alerts.push({ code: "LARGE_DUE_BACKLOG", severity: "critical",
      message: `${duePending} notification(s) are waiting for delivery.` });
  } else if (duePending >= 10) {
    alerts.push({ code: "ELEVATED_DUE_BACKLOG", severity: "warning",
      message: `${duePending} notification(s) are waiting for delivery.` });
  }
  if (oldestOutstandingAgeMinutes !== null && oldestOutstandingAgeMinutes >= 60) {
    alerts.push({ code: "STALE_NOTIFICATION_BACKLOG", severity: "critical",
      message: `The oldest outstanding notification is ${oldestOutstandingAgeMinutes} minute(s) old.` });
  } else if (oldestOutstandingAgeMinutes !== null && oldestOutstandingAgeMinutes >= 15) {
    alerts.push({ code: "AGING_NOTIFICATION_BACKLOG", severity: "warning",
      message: `The oldest outstanding notification is ${oldestOutstandingAgeMinutes} minute(s) old.` });
  }
  if (retryableFailed >= 10) {
    alerts.push({ code: "ELEVATED_RETRYABLE_FAILURES", severity: "warning",
      message: `${retryableFailed} failed notification(s) remain eligible for automatic retry.` });
  }

  return {
    operationalStatus: alerts.some((item) => item.severity === "critical")
      ? "CRITICAL"
      : alerts.length ? "WARNING" : "HEALTHY",
    alertThresholds: {
      duePendingWarning: 10,
      duePendingCritical: 50,
      oldestOutstandingWarningMinutes: 15,
      oldestOutstandingCriticalMinutes: 60,
      retryableFailedWarning: 10,
      exhaustedCritical: 1,
    },
    alerts,
    counts,
    activity: {
      last24Hours: {
        delivered: Number(activity?.deliveredLast24Hours || 0),
        failed: Number(activity?.failedLast24Hours || 0),
        suppressed: Number(activity?.suppressedLast24Hours || 0),
      },
      last7Days: {
        delivered: Number(activity?.deliveredLast7Days || 0),
        failed: Number(activity?.failedLast7Days || 0),
        suppressed: Number(activity?.suppressedLast7Days || 0),
        averageAttemptsForDelivery: activity?.averageAttemptsForDeliveryLast7Days === null
          ? null
          : Number(Number(activity.averageAttemptsForDeliveryLast7Days).toFixed(2)),
      },
      latestDeliveryAt: activity?.latestDeliveryAt || null,
      latestFailureAt: activity?.latestFailureAt || null,
    },
    failedItems,
    exhaustedItems,
    backlog: {
      duePending,
      retryableFailed,
      exhausted,
      oldestOutstandingAt,
      oldestOutstandingAgeMinutes,
    },
  };
}

export function retryExhaustedAdminNotificationDeliveries(actorUserId, input = {}, options = {}) {
  const database = options.database || db;
  const audit = options.recordAuditEvent || recordAuditEvent;
  const ids = Array.isArray(input.ids) ? [...new Set(input.ids)] : [];
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (!ids.length || ids.length > 10 ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1) ||
      reason.length < 10 || reason.length > 500) {
    const error = new Error("Select 1–10 valid notification IDs and provide a recovery reason (10–500 characters).");
    error.statusCode = 400;
    throw error;
  }

  const recover = database.transaction(() => {
    const placeholders = ids.map(() => "?").join(", ");
    const eligible = database.prepare(`
      SELECT id, event_key, attempts
      FROM admin_notification_outbox
      WHERE id IN (${placeholders})
        AND status = 'FAILED'
        AND suppressed_at IS NULL
        AND attempts >= 8
    `).all(...ids);
    if (eligible.length !== ids.length) {
      const error = new Error("One or more selected notifications are no longer eligible for manual recovery. Refresh the delivery health and try again.");
      error.statusCode = 409;
      throw error;
    }
    const updated = database.prepare(`
      UPDATE admin_notification_outbox
      SET status = 'PENDING', attempts = 0, next_attempt_at = CURRENT_TIMESTAMP,
          last_error = NULL
      WHERE id IN (${placeholders})
        AND status = 'FAILED'
        AND suppressed_at IS NULL
        AND attempts >= 8
    `).run(...ids);
    if (updated.changes !== ids.length) {
      const error = new Error("The selected notifications changed during recovery. Refresh and try again.");
      error.statusCode = 409;
      throw error;
    }
    audit({
      actorUserId,
      action: "ADMIN_NOTIFICATION_EXHAUSTED_DELIVERY_MANUALLY_REQUEUED",
      entityType: "ADMIN_NOTIFICATION_OUTBOX",
      metadata: { notificationIds: ids, eventKeys: eligible.map((item) => item.event_key), reason },
    });
    return { queued: updated.changes, notificationIds: ids };
  }).immediate();
  return recover;
}

export function retryFailedAdminNotificationDeliveries(actorUserId, options = {}) {
  const database = options.database || db;
  const audit = options.recordAuditEvent || recordAuditEvent;
  const maxAttempts = 8;
  const result = database.prepare(`
    UPDATE admin_notification_outbox
    SET status = 'PENDING', attempts = 0, next_attempt_at = CURRENT_TIMESTAMP, last_error = NULL
    WHERE status = 'FAILED'
      AND suppressed_at IS NULL
      AND attempts < ?
  `).run(maxAttempts);
  const exhausted = database.prepare(`
    SELECT COUNT(*) AS count
    FROM admin_notification_outbox
    WHERE status = 'FAILED' AND suppressed_at IS NULL AND attempts >= ?
  `).get(maxAttempts).count;
  if (result.changes > 0) {
    audit({ actorUserId, action: "ADMIN_NOTIFICATION_DELIVERY_RETRY_REQUESTED",
      entityType: "ADMIN_NOTIFICATION_OUTBOX",
      metadata: { queuedCount: result.changes, exhaustedSkipped: Number(exhausted) } });
  }
  return { queued: result.changes, exhaustedSkipped: Number(exhausted) };
}

const ADMIN_NOTIFICATION_CLASSIFICATION = {
  GROUNDING_REPORT_READY: { category: "KNOWLEDGE", priority: "NORMAL" },
};

export function listAdminNotifications(userId, options = {}) {
  const status = options.status || "all";
  const page = Math.max(1, Number(options.page) || 1);
  const pageSize = Math.max(1, Math.min(50, Number(options.pageSize) || 10));
  const search = typeof options.search === "string" ? options.search.trim().slice(0, 100) : "";
  const type = typeof options.type === "string" ? options.type : "all";
  const offset = (page - 1) * pageSize;
  const conditions = ["user_id = ?"];
  const parameters = [userId];
  if (status === "unread") conditions.push("is_read = 0");
  if (status === "read") conditions.push("is_read = 1");
  if (type !== "all") {
    conditions.push("notification_type = ?");
    parameters.push(type);
  }
  if (search) {
    conditions.push("(title LIKE ? OR message LIKE ? OR notification_type LIKE ?)");
    const pattern = `%${search}%`;
    parameters.push(pattern, pattern, pattern);
  }
  const whereClause = conditions.join(" AND ");
  const total = db.prepare(`
    SELECT COUNT(*) AS count FROM admin_notifications WHERE ${whereClause}
  `).get(...parameters).count;
  const unreadCount = db.prepare(
    "SELECT COUNT(*) AS count FROM admin_notifications WHERE user_id = ? AND is_read = 0"
  ).get(userId).count;
  const rows = db.prepare(`
    SELECT id, notification_type, title, message, metadata_json, is_read, created_at, read_at
    FROM admin_notifications WHERE ${whereClause}
    ORDER BY id DESC LIMIT ? OFFSET ?
  `).all(...parameters, pageSize, offset);
  const items = rows.map((row) => {
    let metadata = {};
    try { metadata = JSON.parse(row.metadata_json || "{}"); } catch { metadata = {}; }
    const classification = ADMIN_NOTIFICATION_CLASSIFICATION[row.notification_type] || {
      category: "GENERAL", priority: "NORMAL",
    };
    return {
      id: row.id, type: row.notification_type, category: classification.category,
      priority: classification.priority, title: row.title, message: row.message,
      metadata, isRead: Boolean(row.is_read), createdAt: row.created_at, readAt: row.read_at,
    };
  });
  return {
    items, total, unreadCount, page, pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    filters: { status, type, search },
  };
}

export function markAdminNotificationRead(notificationId, userId) {
  const result = db.prepare(`
    UPDATE admin_notifications SET is_read = 1, read_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ? AND is_read = 0
  `).run(notificationId, userId);
  if (result.changes > 0) {
    recordAuditEvent({ actorUserId: userId, action: "ADMIN_NOTIFICATION_READ",
      entityType: "ADMIN_NOTIFICATION", entityId: String(notificationId), metadata: {} });
  }
  return result.changes > 0;
}

export function markAllAdminNotificationsRead(userId) {
  const result = db.prepare(`
    UPDATE admin_notifications
    SET is_read = 1, read_at = CURRENT_TIMESTAMP
    WHERE user_id = ? AND is_read = 0
  `).run(userId);
  if (result.changes > 0) {
    recordAuditEvent({ actorUserId: userId, action: "ADMIN_NOTIFICATIONS_MARKED_READ",
      entityType: "ADMIN_NOTIFICATION", metadata: { updatedCount: result.changes } });
  }
  return { updated: result.changes };
}

export function cleanupExpiredReadAdminNotifications(now = new Date(), options = {}) {
  const database = options.database || db;
  const audit = options.recordAuditEvent || recordAuditEvent;
  const setting = database.prepare(
    "SELECT setting_value FROM admin_settings WHERE setting_key = ?"
  ).get("notifications.retention_days");
  const configuredDays = Number(setting?.setting_value);
  const retentionDays = Number.isInteger(configuredDays) && configuredDays >= 1 && configuredDays <= 3650
    ? configuredDays : 90;
  const result = database.prepare(`
    DELETE FROM admin_notifications
    WHERE is_read = 1
      AND read_at IS NOT NULL
      AND read_at < datetime(?, '-' || ? || ' days')
  `).run(now.toISOString(), retentionDays);
  if (result.changes > 0) {
    audit({ actorUserId: null, action: "ADMIN_NOTIFICATIONS_RETENTION_CLEANUP",
      entityType: "ADMIN_NOTIFICATION", metadata: { deletedCount: result.changes, retentionDays } });
  }
  return { deleted: result.changes, retentionDays };
}

export function deleteReadAdminNotifications(userId) {
  const result = db.prepare(`
    DELETE FROM admin_notifications
    WHERE user_id = ? AND is_read = 1
  `).run(userId);
  if (result.changes > 0) {
    recordAuditEvent({ actorUserId: userId, action: "ADMIN_NOTIFICATIONS_CLEARED",
      entityType: "ADMIN_NOTIFICATION", metadata: { deletedCount: result.changes } });
  }
  return { deleted: result.changes };
}

export function getGroundingReportRun(scheduleId, runId) {
  const row = db.prepare(`
    SELECT id, schedule_id, period_start, period_end, report_json, created_at
    FROM grounding_report_runs WHERE schedule_id = ? AND id = ?
  `).get(scheduleId, runId);
  if (!row) return null;
  let report;
  try { report = JSON.parse(row.report_json); }
  catch {
    const error = new Error("Stored report data is invalid.");
    error.statusCode = 500;
    throw error;
  }
  return { id: row.id, scheduleId: row.schedule_id, periodStart: row.period_start,
    periodEnd: row.period_end, report, createdAt: row.created_at };
}

export function listGroundingReportRuns(scheduleId, limit = 20) {
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  return db.prepare(`
    SELECT id, schedule_id, period_start, period_end, report_json, created_at
    FROM grounding_report_runs WHERE schedule_id = ?
    ORDER BY id DESC LIMIT ?
  `).all(scheduleId, safeLimit).map((row) => ({
    id: row.id, scheduleId: row.schedule_id, periodStart: row.period_start,
    periodEnd: row.period_end, report: JSON.parse(row.report_json), createdAt: row.created_at,
  }));
}

function buildReport(periodStart, periodEnd) {
  const placeholders = ACTIONS.map(() => "?").join(", ");
  const rows = db.prepare(`
    SELECT id, action, entity_id, created_at, metadata_json
    FROM audit_logs
    WHERE entity_type = 'KNOWLEDGE_ANSWER' AND action IN (${placeholders})
      AND datetime(created_at) > datetime(?) AND datetime(created_at) <= datetime(?)
    ORDER BY id ASC
  `).all(...ACTIONS, periodStart, periodEnd);
  const latest = new Map();
  for (const row of rows) {
    let metadata = {};
    try { metadata = JSON.parse(row.metadata_json || "{}"); } catch { metadata = {}; }
    const evaluationAuditId = Number(metadata.evaluationAuditId ?? row.entity_id);
    const sentenceNumber = Number(metadata.sentenceNumber);
    const decision = metadata.decision;
    if (Number.isSafeInteger(evaluationAuditId) && evaluationAuditId > 0 &&
        Number.isSafeInteger(sentenceNumber) && sentenceNumber > 0 &&
        ["APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decision)) {
      latest.set(`${evaluationAuditId}:${sentenceNumber}`, decision);
    }
  }
  const decisions = [...latest.values()];
  return {
    eventCount: rows.length,
    evaluationCount: rows.filter((row) => row.action === ACTIONS[0]).length,
    decisionSentenceCount: decisions.length,
    approvedCount: decisions.filter((item) => item === "APPROVED").length,
    flaggedCount: decisions.filter((item) => item === "FLAGGED").length,
    correctionRequestedCount: decisions.filter((item) => item === "CORRECTION_REQUESTED").length,
  };
}

export function runDueGroundingReports(now = new Date()) {
  // Acquire SQLite's write reservation before reading due schedules. This makes
  // the due-read + report persistence atomic across multiple server processes.
  const runDueSchedules = db.transaction(() => {
    const due = db.prepare(`
      SELECT * FROM grounding_report_schedules
      WHERE is_enabled = 1 AND next_run_at <= ?
      ORDER BY next_run_at ASC, id ASC LIMIT 20
    `).all(now.toISOString());
    let completed = 0;

    for (const row of due) {
      const persistSchedule = db.transaction(() => {
        // Re-read and conditionally claim the schedule inside the write transaction.
        const current = db.prepare(`
          SELECT * FROM grounding_report_schedules
          WHERE id = ? AND is_enabled = 1 AND next_run_at <= ?
        `).get(row.id, now.toISOString());
        if (!current) return false;

        const periodStart = current.last_run_at ||
          new Date(new Date(current.next_run_at).getTime() - 7 * 86400000).toISOString();
        const periodEnd = now.toISOString();
        const report = buildReport(periodStart, periodEnd);
        const schedule = {
          frequency: current.frequency,
          runAtUtc: current.run_at_utc,
          dayOfWeek: current.day_of_week,
          dayOfMonth: current.day_of_month,
        };
        const nextRunAt = nextRunDate(schedule, now);
        const runResult = db.prepare(`
          INSERT INTO grounding_report_runs (schedule_id, period_start, period_end, report_json)
          VALUES (?, ?, ?, ?)
        `).run(current.id, periodStart, periodEnd, JSON.stringify(report));

        if (current.notify_in_app && current.created_by) {
          const reportRunId = Number(runResult.lastInsertRowid);
          const eventKey = `GROUNDING_REPORT_READY:${current.id}:${reportRunId}`;
          if (!isNotificationAllowed(current.created_by, "GROUNDING_REPORT_READY")) {
            recordAuditEvent({
              actorUserId: null,
              action: "ADMIN_NOTIFICATION_SUPPRESSED_BY_PREFERENCE",
              entityType: "ADMIN_NOTIFICATION_PREFERENCE",
              entityId: "GROUNDING_REPORT_READY",
              metadata: { recipientUserId: current.created_by, scheduleId: current.id, reportRunId },
            });
          } else {
            const queued = db.prepare(`
              INSERT OR IGNORE INTO admin_notification_outbox
                (event_key, user_id, notification_type, title, message, metadata_json)
              VALUES (?, ?, 'GROUNDING_REPORT_READY', ?, ?, ?)
            `).run(
              eventKey,
              current.created_by,
              "Scheduled grounding report is ready",
              `Your report for "${current.name}" has been generated.`,
              JSON.stringify({ scheduleId: current.id, reportRunId }),
            );
            if (queued.changes > 0) {
              recordAuditEvent({
                actorUserId: null,
                action: "ADMIN_NOTIFICATION_QUEUED",
                entityType: "ADMIN_NOTIFICATION_OUTBOX",
                entityId: String(queued.lastInsertRowid),
                metadata: {
                  eventKey,
                  notificationType: "GROUNDING_REPORT_READY",
                  recipientUserId: current.created_by,
                },
              });
            }
          }
        }

        const advanced = db.prepare(`
          UPDATE grounding_report_schedules
          SET last_run_at = ?, next_run_at = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND is_enabled = 1 AND next_run_at = ?
        `).run(periodEnd, nextRunAt, current.id, current.next_run_at);
        if (advanced.changes !== 1) {
          throw new Error(`Grounding report schedule ${current.id} changed while being processed.`);
        }

        db.prepare(`
          DELETE FROM grounding_report_runs
          WHERE schedule_id = ?
            AND id NOT IN (
              SELECT id FROM grounding_report_runs
              WHERE schedule_id = ? ORDER BY id DESC LIMIT 100
            )
        `).run(current.id, current.id);

        recordAuditEvent({
          actorUserId: current.created_by,
          action: "GROUNDING_REPORT_GENERATED",
          entityType: "GROUNDING_REPORT_SCHEDULE",
          entityId: String(current.id),
          metadata: { reportRunAt: periodEnd, eventCount: report.eventCount },
        });
        return true;
      });

      try {
        if (persistSchedule()) completed += 1;
      } catch (error) {
        console.error(`Failed to generate grounding report for schedule ${row.id}:`, error);
      }
    }

    return completed;
  });

  return runDueSchedules.immediate();
}
