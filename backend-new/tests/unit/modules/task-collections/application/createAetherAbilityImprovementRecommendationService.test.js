import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityImprovementRecommendationService } from "../../../../../src/modules/task-collections/application/createAetherAbilityImprovementRecommendationService.js";

function performanceFixture(overrides = {}) {
  return {
    windowDays: 30,
    from: "2026-11-17T00:00:00.000Z",
    to: "2026-12-17T00:00:00.000Z",
    source: "existing_audit_logs",
    sourceRecordsRead: 100,
    sourceMayBeTruncated: false,
    abilities: [{
      abilityId: 13,
      abilityName: "Problem Solving",
      started: 20,
      completed: 12,
      failed: 8,
      retries: 5,
      blocked: 4,
      needsInput: 3,
      notConnected: 0,
      qualityRejected: 3,
      humanReviewRequired: 2,
      successRate: 60,
      averageDurationMs: 1200,
      topErrors: [{ code: "ABILITY_OUTPUT_QUALITY_REJECTED", count: 3 }],
      ...overrides,
    }],
  };
}

test("generates evidence-backed recommendations for failure, quality, retry, dependency and input signals", async () => {
  const service = createAetherAbilityImprovementRecommendationService({
    performanceEvaluationService: { async evaluate({ days }) {
      assert.equal(days, 30);
      return performanceFixture();
    } },
  });
  const result = await service.generate({ days: 30 });
  assert.equal(result.method, "DETERMINISTIC_METRIC_RULES");
  assert.equal(result.recommendations.length, 5);
  assert.ok(result.recommendations.some(item => item.id === "ability-13-failure-rate"));
  assert.ok(result.recommendations.some(item => item.id === "ability-13-quality-rejections"));
  assert.ok(result.recommendations.some(item => item.id === "ability-13-retry-rate"));
  assert.ok(result.recommendations.some(item => item.id === "ability-13-dependency-blocks"));
  assert.ok(result.recommendations.some(item => item.id === "ability-13-input-clarity"));
  for (const item of result.recommendations) {
    assert.equal(item.requiresHumanApproval, true);
    assert.equal(item.automaticChangeAllowed, false);
    assert.ok(item.evidence.length > 0);
    assert.ok(item.validationPlan.length > 0);
  }
  assert.equal(result.summary.high, result.recommendations.filter(item => item.priority === "HIGH").length);
});

test("does not produce failure or quality rate recommendations for small samples", async () => {
  const service = createAetherAbilityImprovementRecommendationService({
    performanceEvaluationService: { async evaluate() {
      return performanceFixture({ started: 4, completed: 1, failed: 3, retries: 0, blocked: 0, needsInput: 0, qualityRejected: 2 });
    } },
  });
  const result = await service.generate();
  assert.equal(result.recommendations.some(item => item.id === "ability-13-failure-rate"), false);
  assert.equal(result.recommendations.some(item => item.id === "ability-13-quality-rejections"), false);
});

test("returns no recommendations when performance has no actionable signals", async () => {
  const service = createAetherAbilityImprovementRecommendationService({
    performanceEvaluationService: { async evaluate() {
      return { ...performanceFixture(), abilities: [performanceFixture({ started: 4, completed: 4, failed: 0, retries: 0, blocked: 0, needsInput: 0, qualityRejected: 0 }).abilities[0]] };
    } },
  });
  const result = await service.generate();
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.summary.total, 0);
});

test("caps recommendation count and propagates unsupported time window errors", async () => {
  const many = Array.from({ length: 40 }, (_, index) => ({
    abilityId: (index % 20) + 1,
    abilityName: `Ability ${(index % 20) + 1}`,
    started: 20, completed: 5, failed: 15, retries: 5, blocked: 4, needsInput: 3,
    qualityRejected: 4, topErrors: [],
  }));
  const service = createAetherAbilityImprovementRecommendationService({
    performanceEvaluationService: { async evaluate() { return { ...performanceFixture(), abilities: many }; } },
  });
  const result = await service.generate();
  assert.ok(result.recommendations.length <= 30);
  const failingService = createAetherAbilityImprovementRecommendationService({
    performanceEvaluationService: { async evaluate() { throw Object.assign(new Error("Bad window"), { code: "AETHER_PERFORMANCE_WINDOW_INVALID", statusCode: 400 }); } },
  });
  await assert.rejects(() => failingService.generate({ days: 14 }), { code: "AETHER_PERFORMANCE_WINDOW_INVALID" });
});
