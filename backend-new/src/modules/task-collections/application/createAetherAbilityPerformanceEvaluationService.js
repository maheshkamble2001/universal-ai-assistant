const ALLOWED_WINDOWS = new Set([7, 30, 90]);
const PAGE_SIZE = 100;
const MAX_SOURCE_RECORDS = 5000;

function asPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function round(value, places = 2) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}
function eventTypeOf(item) {
  const action = String(item?.action || "");
  const prefix = "aether.ability.execution.";
  return action.startsWith(prefix) ? action.slice(prefix.length).toUpperCase() : "";
}
function detailsOf(item) {
  return asPlainObject(asPlainObject(item?.metadata).details);
}
function newBucket(id, name) {
  return {
    abilityId: id,
    abilityName: name || `Ability ${id}`,
    started: 0,
    completed: 0,
    failed: 0,
    retries: 0,
    blocked: 0,
    needsInput: 0,
    notConnected: 0,
    qualityRejected: 0,
    humanReviewRequired: 0,
    totalDurationMs: 0,
    durationSamples: 0,
    errorCodes: {},
  };
}
function summarize(bucket) {
  const terminal = bucket.completed + bucket.failed;
  return Object.freeze({
    abilityId: bucket.abilityId,
    abilityName: bucket.abilityName,
    started: bucket.started,
    completed: bucket.completed,
    failed: bucket.failed,
    retries: bucket.retries,
    blocked: bucket.blocked,
    needsInput: bucket.needsInput,
    notConnected: bucket.notConnected,
    qualityRejected: bucket.qualityRejected,
    humanReviewRequired: bucket.humanReviewRequired,
    successRate: terminal ? round((bucket.completed / terminal) * 100) : null,
    averageDurationMs: bucket.durationSamples ? Math.round(bucket.totalDurationMs / bucket.durationSamples) : null,
    topErrors: Object.entries(bucket.errorCodes)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([code, count]) => Object.freeze({ code, count })),
  });
}

export function createAetherAbilityPerformanceEvaluationService({ activityService, now = () => new Date() } = {}) {
  if (!activityService || typeof activityService.list !== "function") {
    throw new TypeError("Aether performance evaluation requires the existing activity service.");
  }
  return Object.freeze({
    async evaluate({ days = 30 } = {}) {
      const windowDays = Number(days);
      if (!ALLOWED_WINDOWS.has(windowDays)) {
        throw Object.assign(new Error("Performance window must be 7, 30, or 90 days."), {
          code: "AETHER_PERFORMANCE_WINDOW_INVALID",
          statusCode: 400,
        });
      }
      const end = now();
      const start = new Date(end.getTime() - windowDays * 24 * 60 * 60 * 1000);
      const records = [];
      let offset = 0;
      let totalAvailable = 0;
      while (offset < MAX_SOURCE_RECORDS) {
        const page = await activityService.list({ module: "AETHER", limit: PAGE_SIZE, offset });
        const items = Array.isArray(page?.items) ? page.items : [];
        totalAvailable = Number(page?.total) || items.length;
        records.push(...items);
        offset += items.length;
        if (!items.length || offset >= totalAvailable || items.length < PAGE_SIZE) break;
      }
      const buckets = new Map();
      let eventCount = 0;
      let ignoredOutOfWindow = 0;
      for (const item of records) {
        const type = eventTypeOf(item);
        if (!type) continue;
        const createdAt = new Date(item.createdAt);
        if (Number.isNaN(createdAt.getTime()) || createdAt < start || createdAt > end) {
          ignoredOutOfWindow += 1;
          continue;
        }
        const details = detailsOf(item);
        const id = Number(details.abilityId);
        if (!Number.isInteger(id) || id < 1 || id > 20) continue;
        eventCount += 1;
        if (!buckets.has(id)) buckets.set(id, newBucket(id, details.abilityName));
        const bucket = buckets.get(id);
        if (details.abilityName && bucket.abilityName === `Ability ${id}`) bucket.abilityName = String(details.abilityName).slice(0, 120);
        if (type === "STARTED") bucket.started += 1;
        else if (type === "COMPLETED") {
          bucket.completed += 1;
          const duration = Number(details.durationMs);
          if (Number.isFinite(duration) && duration >= 0) { bucket.totalDurationMs += duration; bucket.durationSamples += 1; }
        } else if (type === "FAILED") {
          bucket.failed += 1;
          const duration = Number(details.durationMs);
          if (Number.isFinite(duration) && duration >= 0) { bucket.totalDurationMs += duration; bucket.durationSamples += 1; }
          const code = String(details.errorCode || "UNKNOWN").slice(0, 100);
          bucket.errorCodes[code] = (bucket.errorCodes[code] || 0) + 1;
          if (code === "ABILITY_OUTPUT_QUALITY_REJECTED" || details.qualityStatus === "REJECTED") bucket.qualityRejected += 1;
          if (details.humanReviewRequired === true) bucket.humanReviewRequired += 1;
        } else if (type === "RETRY_SCHEDULED") bucket.retries += 1;
        else if (type === "BLOCKED_DEPENDENCY") bucket.blocked += 1;
        else if (type === "NEEDS_INPUT") bucket.needsInput += 1;
        else if (type === "NOT_CONNECTED") bucket.notConnected += 1;
      }
      const abilities = [...buckets.values()].map(summarize).sort((a, b) => a.abilityId - b.abilityId);
      const totals = abilities.reduce((sum, item) => {
        for (const key of ["started", "completed", "failed", "retries", "blocked", "needsInput", "notConnected", "qualityRejected", "humanReviewRequired"]) sum[key] += item[key];
        return sum;
      }, { started: 0, completed: 0, failed: 0, retries: 0, blocked: 0, needsInput: 0, notConnected: 0, qualityRejected: 0, humanReviewRequired: 0 });
      const terminal = totals.completed + totals.failed;
      return Object.freeze({
        windowDays,
        from: start.toISOString(),
        to: end.toISOString(),
        source: "existing_audit_logs",
        sourceRecordsRead: records.length,
        sourceRecordLimit: MAX_SOURCE_RECORDS,
        sourceMayBeTruncated: totalAvailable > records.length,
        eventCount,
        totals: Object.freeze({ ...totals, successRate: terminal ? round((totals.completed / terminal) * 100) : null }),
        abilities: Object.freeze(abilities),
        notes: Object.freeze([
          "Success rate uses completed and failed terminal ability events only.",
          "Average duration uses completed and failed events that include durationMs.",
          "Metrics reflect retained audit records; missing or expired records are not inferred.",
          "Structural quality rejection counts are not semantic correctness scores.",
        ]),
      });
    },
  });
}
