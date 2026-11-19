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
  `);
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
    isEnabled: Boolean(row.is_enabled), nextRunAt: row.next_run_at,
    lastRunAt: row.last_run_at, createdAt: row.created_at,
  };
}

export function createGroundingReportSchedule(input, actorUserId) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const frequency = input.frequency;
  const runAtUtc = input.runAtUtc;
  const dayOfWeek = input.dayOfWeek === undefined ? null : Number(input.dayOfWeek);
  const dayOfMonth = input.dayOfMonth === undefined ? null : Number(input.dayOfMonth);
  if (name.length < 2 || name.length > 100 ||
      !["DAILY", "WEEKLY", "MONTHLY"].includes(frequency) ||
      typeof runAtUtc !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(runAtUtc) ||
      (frequency === "WEEKLY" && (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6)) ||
      (frequency === "MONTHLY" && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 28))) {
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
      (name, frequency, run_at_utc, day_of_week, day_of_month, next_run_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name, frequency, runAtUtc, frequency === "WEEKLY" ? dayOfWeek : null,
    frequency === "MONTHLY" ? dayOfMonth : null, nextRunAt, actorUserId);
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
  const due = db.prepare(`
    SELECT * FROM grounding_report_schedules
    WHERE is_enabled = 1 AND next_run_at <= ?
    ORDER BY next_run_at ASC LIMIT 20
  `).all(now.toISOString());
  let completed = 0;
  for (const row of due) {
    const periodStart = row.last_run_at || new Date(new Date(row.next_run_at).getTime() - 7 * 86400000).toISOString();
    const periodEnd = now.toISOString();
    const report = buildReport(periodStart, periodEnd);
    const schedule = { frequency: row.frequency, runAtUtc: row.run_at_utc,
      dayOfWeek: row.day_of_week, dayOfMonth: row.day_of_month };
    const nextRunAt = nextRunDate(schedule, now);
    const persist = db.transaction(() => {
      db.prepare(`
        INSERT INTO grounding_report_runs (schedule_id, period_start, period_end, report_json)
        VALUES (?, ?, ?, ?)
      `).run(row.id, periodStart, periodEnd, JSON.stringify(report));
      db.prepare(`
        UPDATE grounding_report_schedules
        SET last_run_at = ?, next_run_at = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(periodEnd, nextRunAt, row.id);
      db.prepare(`
        DELETE FROM grounding_report_runs
        WHERE schedule_id = ?
          AND id NOT IN (
            SELECT id FROM grounding_report_runs
            WHERE schedule_id = ? ORDER BY id DESC LIMIT 100
          )
      `).run(row.id, row.id);
    });
    persist();
    recordAuditEvent({ actorUserId: row.created_by, action: "GROUNDING_REPORT_GENERATED",
      entityType: "GROUNDING_REPORT_SCHEDULE", entityId: String(row.id),
      metadata: { reportRunAt: periodEnd, eventCount: report.eventCount } });
    completed += 1;
  }
  return completed;
}
