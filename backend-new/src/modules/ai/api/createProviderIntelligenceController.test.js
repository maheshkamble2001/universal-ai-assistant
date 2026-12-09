import test from "node:test";
import assert from "node:assert/strict";
import { createProviderIntelligenceController } from "./createProviderIntelligenceController.js";

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test("status reports source and safety mode", () => {
  const controller = createProviderIntelligenceController({
    intelligenceService: { listSources: () => [{ id: "installed-provider-catalog", configured: true }], collectAndVerify: async () => ({}) },
  });
  const res = response();
  controller.status({}, res);
  assert.equal(res.body.data.verificationMode, "independent-verifier-required");
  assert.equal(res.body.data.persistence, "proposal-only");
  assert.equal(res.body.data.sources.length, 1);
});

test("collect passes optional provider filter and returns report", async () => {
  let received;
  const report = { findings: [], persistence: "NOT_PERFORMED" };
  const controller = createProviderIntelligenceController({
    intelligenceService: { listSources: () => [], collectAndVerify: async (input) => { received = input; return report; } },
  });
  const res = response();
  await controller.collect({ body: { providerId: "  GROQ " } }, res);
  assert.deepEqual(received, { providerId: "groq" });
  assert.equal(res.body.data, report);
});

test("collect returns safe failure response when collection throws", async () => {
  const controller = createProviderIntelligenceController({
    intelligenceService: { listSources: () => [], collectAndVerify: async () => { throw new Error("source unavailable"); } },
  });
  const res = response();
  await controller.collect({ body: {} }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.code, "PROVIDER_INTELLIGENCE_FAILED");
});
