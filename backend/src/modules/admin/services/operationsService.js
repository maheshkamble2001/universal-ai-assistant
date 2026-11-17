import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import db from "../../../config/database.js";

const BACKUP_DIRECTORY = path.resolve(process.cwd(), "storage", "admin-backups");

function safeCount(sql) {
  return Number(db.prepare(sql).pluck().get() || 0);
}

export function getSystemMonitoringSnapshot() {
  const memory = process.memoryUsage();
  const pageCount = Number(db.pragma("page_count", { simple: true }) || 0);
  const pageSize = Number(db.pragma("page_size", { simple: true }) || 0);
  const databaseBytes = db.name && db.name !== ":memory:"
    ? null
    : pageCount * pageSize;

  let databaseFileBytes = databaseBytes;
  if (db.name && db.name !== ":memory:") {
    try {
      databaseFileBytes = Number((awaitableStat(db.name)) || databaseBytes);
    } catch {
      databaseFileBytes = databaseBytes;
    }
  }

  return {
    status: "operational",
    checkedAt: new Date().toISOString(),
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      uptimeSeconds: Math.floor(process.uptime()),
      processMemory: {
        rssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed,
        heapTotalBytes: memory.heapTotal,
        externalBytes: memory.external,
      },
      hostMemory: {
        totalBytes: os.totalmem(),
        freeBytes: os.freemem(),
      },
      cpuCount: os.cpus().length,
    },
    database: {
      engine: "SQLite",
      fileBytes: databaseFileBytes,
      pageCount,
      pageSize,
      journalMode: db.pragma("journal_mode", { simple: true }),
      integrity: db.pragma("quick_check", { simple: true }),
    },
    counts: {
      users: safeCount("SELECT COUNT(*) FROM users"),
      activeUsers: safeCount("SELECT COUNT(*) FROM users WHERE is_active = 1"),
      workspaces: safeCount("SELECT COUNT(*) FROM workspaces"),
      conversations: safeCount("SELECT COUNT(*) FROM conversations"),
      messages: safeCount("SELECT COUNT(*) FROM messages"),
      activeSessions: safeCount("SELECT COUNT(*) FROM auth_sessions WHERE is_active = 1 AND expires_at > CURRENT_TIMESTAMP"),
      enabledProviders: safeCount("SELECT COUNT(*) FROM ai_providers WHERE is_enabled = 1"),
      enabledModels: safeCount("SELECT COUNT(*) FROM ai_models WHERE is_enabled = 1"),
    },
  };
}

function awaitableStat(filePath) {
  // Synchronous metadata lookup is intentionally avoided in request handlers.
  return fs.stat(filePath).then((stat) => stat.size);
}

export function getUsageReport(days = 7) {
  const safeDays = Number.isInteger(days) ? Math.min(Math.max(days, 1), 90) : 7;
  const dailyMessages = db.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS total
    FROM messages
    WHERE created_at >= datetime('now', ?)
    GROUP BY date(created_at)
    ORDER BY day ASC
  `).all(`-${safeDays - 1} days`);
  const dailyConversations = db.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS total
    FROM conversations
    WHERE created_at >= datetime('now', ?)
    GROUP BY date(created_at)
    ORDER BY day ASC
  `).all(`-${safeDays - 1} days`);
  const totals = {
    users: safeCount("SELECT COUNT(*) FROM users"),
    activeUsers: safeCount("SELECT COUNT(*) FROM users WHERE is_active = 1"),
    conversations: safeCount("SELECT COUNT(*) FROM conversations"),
    messages: safeCount("SELECT COUNT(*) FROM messages"),
    messagesInPeriod: dailyMessages.reduce((sum, row) => sum + Number(row.total), 0),
    conversationsInPeriod: dailyConversations.reduce((sum, row) => sum + Number(row.total), 0),
    auditEventsInPeriod: Number(db.prepare(
      "SELECT COUNT(*) FROM audit_logs WHERE created_at >= datetime('now', ?)"
    ).pluck().get(`-${safeDays - 1} days`) || 0),
  };
  return {
    periodDays: safeDays,
    generatedAt: new Date().toISOString(),
    totals,
    dailyMessages,
    dailyConversations,
  };
}

export async function createDatabaseBackup() {
  if (!db.name || db.name === ":memory:") {
    const error = new Error("A file-backed SQLite database is required to create a backup.");
    error.statusCode = 409;
    throw error;
  }
  await fs.mkdir(BACKUP_DIRECTORY, { recursive: true, mode: 0o700 });
  await fs.chmod(BACKUP_DIRECTORY, 0o700);
  const filename = `universal-ai-assistant-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}.sqlite`;
  const filePath = path.join(BACKUP_DIRECTORY, filename);
  await db.backup(filePath);
  await fs.chmod(filePath, 0o600);
  const stat = await fs.stat(filePath);
  return {
    filename,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
    status: "completed",
  };
}

export async function listDatabaseBackups() {
  await fs.mkdir(BACKUP_DIRECTORY, { recursive: true, mode: 0o700 });
  const entries = await fs.readdir(BACKUP_DIRECTORY, { withFileTypes: true });
  const backups = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/^universal-ai-assistant-[0-9TzZ-]+-[a-f0-9]{8}\.sqlite$/.test(entry.name)) {
      continue;
    }
    const stat = await fs.stat(path.join(BACKUP_DIRECTORY, entry.name));
    backups.push({
      filename: entry.name,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    });
  }
  return backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
}
