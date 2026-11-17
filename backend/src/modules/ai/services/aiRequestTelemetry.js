import { randomUUID } from "node:crypto";

const MAX_LABEL_LENGTH = 120;

function safeLabel(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, MAX_LABEL_LENGTH);
  return normalized || null;
}

export function recordAIRequestEvent(database, event) {
  if (!database || !event || typeof event !== "object") {
    throw new TypeError("A database and AI request event are required.");
  }

  const outcome = event.outcome === "SUCCESS" ? "SUCCESS" : "FAILURE";
  const latencyMs = Number.isFinite(event.latencyMs)
    ? Math.max(0, Math.min(Math.round(event.latencyMs), 86400000))
    : 0;
  const httpStatus = Number.isInteger(event.httpStatus)
    ? Math.min(Math.max(event.httpStatus, 100), 599)
    : 500;

  const result = database.prepare(`
    INSERT INTO ai_request_events (
      request_id, user_id, profile_id, provider_name, model_name,
      outcome, http_status, latency_ms, failure_code
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    randomUUID(),
    Number.isSafeInteger(event.userId) && event.userId > 0 ? event.userId : null,
    Number.isSafeInteger(event.profileId) && event.profileId > 0 ? event.profileId : null,
    safeLabel(event.providerName),
    safeLabel(event.modelName),
    outcome,
    httpStatus,
    latencyMs,
    outcome === "FAILURE" ? safeLabel(event.failureCode) : null,
  );

  return Number(result.lastInsertRowid);
}

export function getAIRequestSummary(database, days = 7) {
  const periodDays = Number.isInteger(days) ? Math.min(Math.max(days, 1), 90) : 7;
  const modifier = `-${periodDays - 1} days`;

  const totals = database.prepare(`
    SELECT
      COUNT(*) AS totalRequests,
      SUM(CASE WHEN outcome = 'SUCCESS' THEN 1 ELSE 0 END) AS successfulRequests,
      SUM(CASE WHEN outcome = 'FAILURE' THEN 1 ELSE 0 END) AS failedRequests,
      ROUND(AVG(latency_ms)) AS averageLatencyMs
    FROM ai_request_events
    WHERE created_at >= datetime('now', ?)
  `).get(modifier);

  const totalRequests = Number(totals.totalRequests || 0);
  const successfulRequests = Number(totals.successfulRequests || 0);
  const failedRequests = Number(totals.failedRequests || 0);

  const byProvider = database.prepare(`
    SELECT COALESCE(provider_name, 'Unknown') AS provider,
      COUNT(*) AS requests,
      SUM(CASE WHEN outcome = 'SUCCESS' THEN 1 ELSE 0 END) AS successes,
      SUM(CASE WHEN outcome = 'FAILURE' THEN 1 ELSE 0 END) AS failures
    FROM ai_request_events
    WHERE created_at >= datetime('now', ?)
    GROUP BY provider_name
    ORDER BY requests DESC, provider ASC
  `).all(modifier);

  const byModel = database.prepare(`
    SELECT COALESCE(model_name, 'Unknown') AS model,
      COUNT(*) AS requests,
      SUM(CASE WHEN outcome = 'SUCCESS' THEN 1 ELSE 0 END) AS successes,
      SUM(CASE WHEN outcome = 'FAILURE' THEN 1 ELSE 0 END) AS failures
    FROM ai_request_events
    WHERE created_at >= datetime('now', ?)
    GROUP BY model_name
    ORDER BY requests DESC, model ASC
  `).all(modifier);

  const recentRequests = database.prepare(`
    SELECT id, provider_name AS provider, model_name AS model,
      outcome, http_status AS httpStatus, latency_ms AS latencyMs,
      failure_code AS failureCode, created_at AS createdAt
    FROM ai_request_events
    ORDER BY created_at DESC, id DESC
    LIMIT 25
  `).all();

  return {
    periodDays,
    generatedAt: new Date().toISOString(),
    totals: {
      totalRequests,
      successfulRequests,
      failedRequests,
      successRate: totalRequests
        ? Number(((successfulRequests / totalRequests) * 100).toFixed(1))
        : 0,
      averageLatencyMs: Number(totals.averageLatencyMs || 0),
      tokenUsage: "not_available",
      costTracking: "not_available",
    },
    byProvider,
    byModel,
    recentRequests,
  };
}
