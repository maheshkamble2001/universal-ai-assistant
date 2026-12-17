import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityPerformanceEvaluationService } from "../../../../../src/modules/task-collections/application/createAetherAbilityPerformanceEvaluationService.js";

function audit(action, details, createdAt = "2026-12-17T08:00:00.000Z") {
  return { action: `aether.ability.execution.${action.toLowerCase()}`, createdAt, metadata: { module: "AETHER", details } };
}

test("aggregates per-ability success, retry, duration, quality and failure metrics", async () => {
  const rows = [
    audit("STARTED", { abilityId: 18, abilityName: "Communication" }),
    audit("RETRY_SCHEDULED", { abilityId: 18, abilityName: "Communication" }),
    audit("COMPLETED", { abilityId: 18, abilityName: "Communication", durationMs: 1200 }),
    audit("STARTED", { abilityId: 18, abilityName: "Communication" }),
    audit("FAILED", { abilityId: 18, abilityName: "Communication", durationMs: 800, errorCode: "ABILITY_OUTPUT_QUALITY_REJECTED", qualityStatus: "REJECTED", humanReviewRequired: true }),
    audit("BLOCKED_DEPENDENCY", { abilityId: 15, abilityName: "Decision Making", blockedBy: [13] }),
    audit("NEEDS_INPUT", { abilityId: 14, abilityName: "Research" }),
    audit("NOT_CONNECTED", { abilityId: 19, abilityName: "Tool Usage" }),
    audit("SUMMARY", { selected: 3 }),
  ];
  const activityService = { async list({ limit, offset, module }) {
    assert.equal(module, "AETHER");
    return { items: rows.slice(offset, offset + limit), total: rows.length };
  } };
  const service = createAetherAbilityPerformanceEvaluationService({
    activityService,
    now: () => new Date("2026-12-17T12:00:00.000Z"),
  });
  const result = await service.evaluate({ days: 30 });
  const communication = result.abilities.find(item => item.abilityId === 18);
  assert.equal(result.eventCount, 8);
  assert.equal(communication.started, 2);
  assert.equal(communication.completed, 1);
  assert.equal(communication.failed, 1);
  assert.equal(communication.retries, 1);
  assert.equal(communication.successRate, 50);
  assert.equal(communication.averageDurationMs, 1000);
  assert.equal(communication.qualityRejected, 1);
  assert.equal(communication.humanReviewRequired, 1);
  assert.equal(result.totals.blocked, 1);
  assert.equal(result.totals.needsInput, 1);
  assert.equal(result.totals.notConnected, 1);
  assert.equal(result.source, "existing_audit_logs");
});

test("excludes out-of-window events and rejects unsupported windows", async () => {
  const rows = [
    audit("COMPLETED", { abilityId: 13, durationMs: 100 }, "2026-12-17T08:00:00.000Z"),
    audit("FAILED", { abilityId: 13, errorCode: "OLD" }, "2026-10-01T08:00:00.000Z"),
  ];
  const service = createAetherAbilityPerformanceEvaluationService({
    activityService: { async list() { return { items: rows, total: rows.length }; } },
    now: () => new Date("2026-12-17T12:00:00.000Z"),
  });
  const result = await service.evaluate({ days: 7 });
  assert.equal(result.eventCount, 1);
  assert.equal(result.abilities[0].completed, 1);
  await assert.rejects(() => service.evaluate({ days: 14 }), { code: "AETHER_PERFORMANCE_WINDOW_INVALID" });
});

test("reports when the bounded audit source is truncated", async () => {
  let calls = 0;
  const service = createAetherAbilityPerformanceEvaluationService({
    activityService: { async list({ limit, offset }) {
      calls += 1;
      return { items: Array.from({ length: limit }, (_, index) => audit("STARTED", { abilityId: 11 }, new Date(Date.UTC(2026, 11, 17, 8, 0, 0) - (offset + index) * 1000).toISOString())), total: 6000 };
    } },
    now: () => new Date("2026-12-17T12:00:00.000Z"),
  });
  const result = await service.evaluate({ days: 90 });
  assert.equal(result.sourceRecordsRead, 5000);
  assert.equal(result.sourceRecordLimit, 5000);
  assert.equal(result.sourceMayBeTruncated, true);
  assert.equal(calls, 50);
});
