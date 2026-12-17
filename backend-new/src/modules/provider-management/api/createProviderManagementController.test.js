import test from "node:test";
import assert from "node:assert/strict";
import { createProviderManagementController } from "./createProviderManagementController.js";

function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("returns provider token and estimated cost usage summary", async () => {
  const calls = [];
  const controller = createProviderManagementController({
    usageTelemetry: { getSummary: async (options) => { calls.push(options); return { available: true, days: options.days, totals: { inputTokens: 100, outputTokens: 50, estimatedCostUsd: 0.000035 }, providers: [] }; } },
  });
  const res = responseRecorder();
  await controller.getUsageSummary({ query: { days: "7" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.totals.estimatedCostUsd, 0.000035);
  assert.deepEqual(calls, [{ days: 7 }]);
});

test("rejects invalid provider usage summary ranges", async () => {
  const controller = createProviderManagementController({ usageTelemetry: { getSummary: async () => ({}) } });
  const res = responseRecorder();
  await controller.getUsageSummary({ query: { days: "365" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "PROVIDER_USAGE_INVALID_RANGE");
});

test("reports unavailable provider usage telemetry", async () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  await controller.getUsageSummary({ query: {} }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, "PROVIDER_USAGE_TELEMETRY_UNAVAILABLE");
});

test("lists Provider Management modules in display order", () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  controller.listModules({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data[0].id, "dashboard");
  assert.equal(res.body.data.length, 16);
});

test("returns one known module", () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  controller.getModule({ params: { moduleId: "discovery" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.name, "AI Provider Discovery");
});

test("returns 404 for unknown module", () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  controller.getModule({ params: { moduleId: "unknown" } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.code, "PROVIDER_MANAGEMENT_MODULE_NOT_FOUND");
});
