import test from "node:test";
import assert from "node:assert/strict";
import { createProviderIntelligenceService } from "./createProviderIntelligenceService.js";

const fixedNow = () => new Date("2026-12-09T06:00:00.000Z");
const record = (overrides = {}) => ({
  providerId: "google-gemini",
  key: "models/gemini-example",
  value: { contextWindow: 128000 },
  sourceUrl: "https://ai.google.dev/gemini-api/docs",
  collectedAt: "2026-12-09T05:00:00.000Z",
  ...overrides,
});

test("collects from sources and returns a verified change proposal without persisting", async () => {
  let persisted = false;
  const service = createProviderIntelligenceService({
    sources: [{ id: "google-docs", collect: async () => [record()] }],
    verifier: async () => ({ verified: true, verifierId: "official-docs-check", evidenceUrl: "https://ai.google.dev/gemini-api/docs" }),
    currentRecords: async () => [],
    clock: fixedNow,
  });

  const report = await service.collectAndVerify({ providerId: "google-gemini" });
  assert.equal(report.findings[0].status, "VERIFIED_CHANGE");
  assert.equal(report.findings[0].proposedValue.contextWindow, 128000);
  assert.equal(report.persistence, "NOT_PERFORMED");
  assert.equal(persisted, false);
});

test("does not mark data verified when no independent verifier confirms it", async () => {
  const service = createProviderIntelligenceService({
    sources: [{ id: "docs", collect: async () => [record()] }],
    currentRecords: async () => [],
    clock: fixedNow,
  });
  const report = await service.collectAndVerify();
  assert.equal(report.findings[0].status, "NEEDS_REVIEW");
  assert.equal(report.findings[0].verification.verified, false);
});

test("rejects invalid and non-HTTPS source records", async () => {
  const service = createProviderIntelligenceService({
    sources: [{ id: "untrusted-feed", collect: async () => [record({ sourceUrl: "http://example.com" })] }],
    verifier: async () => ({ verified: true }),
    clock: fixedNow,
  });
  const report = await service.collectAndVerify();
  assert.equal(report.findings[0].status, "REJECTED");
  assert.match(report.findings[0].errors.join(" "), /HTTPS/);
});

test("reports duplicate records for review instead of silently overwriting", async () => {
  const service = createProviderIntelligenceService({
    sources: [
      { id: "source-a", collect: async () => [record()] },
      { id: "source-b", collect: async () => [record()] },
    ],
    verifier: async () => ({ verified: true }),
    clock: fixedNow,
  });
  const report = await service.collectAndVerify();
  assert.deepEqual(report.findings.map((item) => item.status), ["VERIFIED_CHANGE", "NEEDS_REVIEW"]);
});

test("isolates source failures and continues collecting from other sources", async () => {
  const service = createProviderIntelligenceService({
    sources: [
      { id: "broken-source", collect: async () => { throw new Error("temporarily unavailable"); } },
      { id: "healthy-source", collect: async () => [record()] },
    ],
    verifier: async () => ({ verified: true }),
    clock: fixedNow,
  });
  const report = await service.collectAndVerify();
  assert.equal(report.sources[0].error.message, "temporarily unavailable");
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].status, "VERIFIED_CHANGE");
});

test("rejects duplicate source identifiers", () => {
  assert.throws(() => createProviderIntelligenceService({
    sources: [
      { id: "official", collect: async () => [] },
      { id: "official", collect: async () => [] },
    ],
  }), /Duplicate provider intelligence source/);
});
