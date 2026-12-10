const SAFE_CODE = /^[A-Z0-9_.-]{1,80}$/;

function safeText(value, fallback, maxLength = 120) {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim().slice(0, maxLength);
  return normalized || fallback;
}

export function recordDiagnosticEvent(database, event) {
  if (!database || !event) throw new TypeError("Database and diagnostic event are required.");
  const errorCode = typeof event.errorCode === "string" && SAFE_CODE.test(event.errorCode)
    ? event.errorCode
    : null;
  return database.prepare(`
    INSERT OR IGNORE INTO system_diagnostic_events (
      request_id, user_id, error_type, error_code, http_status, method, route
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    safeText(event.requestId, "unknown", 80),
    Number.isSafeInteger(event.userId) && event.userId > 0 ? event.userId : null,
    safeText(event.errorType, "Error", 80),
    errorCode,
    Number.isInteger(event.httpStatus) ? Math.min(Math.max(event.httpStatus, 400), 599) : 500,
    safeText(event.method, "UNKNOWN", 12).toUpperCase(),
    safeText(event.route, "<unmatched>", 180),
  );
}

export function getDiagnosticEvents(database, days = 7) {
  const periodDays = Number.isInteger(days) ? Math.min(Math.max(days, 1), 90) : 7;
  const modifier = `-${periodDays - 1} days`;
  const summary = database.prepare(`
    SELECT COUNT(*) AS total,
      SUM(CASE WHEN http_status >= 500 THEN 1 ELSE 0 END) AS serverErrors,
      SUM(CASE WHEN http_status BETWEEN 400 AND 499 THEN 1 ELSE 0 END) AS clientErrors
    FROM system_diagnostic_events
    WHERE created_at >= datetime('now', ?)
  `).get(modifier);
  const events = database.prepare(`
    SELECT id, request_id AS requestId, user_id AS userId,
      error_type AS errorType, error_code AS errorCode,
      http_status AS httpStatus, method, route, created_at AS createdAt
    FROM system_diagnostic_events
    WHERE created_at >= datetime('now', ?)
    ORDER BY created_at DESC, id DESC
    LIMIT 100
  `).all(modifier);
  return {
    periodDays,
    generatedAt: new Date().toISOString(),
    totals: {
      total: Number(summary.total || 0),
      serverErrors: Number(summary.serverErrors || 0),
      clientErrors: Number(summary.clientErrors || 0),
    },
    events,
  };
}
