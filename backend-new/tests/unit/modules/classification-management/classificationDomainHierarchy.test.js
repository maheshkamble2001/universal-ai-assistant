import test from "node:test";
import assert from "node:assert/strict";
import { getClassificationDomainContext, normalizeClassificationDomain } from "../../../../src/modules/classification-management/domain/classificationDomainHierarchy.js";

const MANAGEMENT_KEYS = [
  "profession", "role", "designation", "skill", "expertise", "category", "responsibility", "department",
  "business", "industry", "requirement", "goal", "objective", "project", "client", "process", "workflow",
  "location", "resource", "tool",
];

test("supports Personal, Professional and IT generation domains", () => {
  for (const domain of ["personal", "professional", "it"]) {
    const context = getClassificationDomainContext(domain, "profession");
    assert.equal(context.domainKey, domain);
    assert.ok(context.domainLabel);
    assert.ok(context.generationScope.length > 30);
    assert.ok(Array.isArray(context.qualityRules));
  }
});

test("provides a parent hierarchy entry for every Management in every domain", () => {
  for (const domain of ["personal", "professional", "it"]) {
    for (const managementKey of MANAGEMENT_KEYS) {
      const context = getClassificationDomainContext(domain, managementKey);
      assert.ok(Array.isArray(context.parentManagementKeys), `${domain}:${managementKey}`);
      assert.ok(context.parentManagementKeys.every((key) => MANAGEMENT_KEYS.includes(key)));
    }
  }
});

test("rejects unsupported domains instead of silently selecting a different domain", () => {
  assert.equal(normalizeClassificationDomain("personal"), "personal");
  assert.equal(normalizeClassificationDomain("professional"), "professional");
  assert.equal(normalizeClassificationDomain("IT"), "it");
  assert.equal(normalizeClassificationDomain("finance"), null);
  assert.throws(() => getClassificationDomainContext("finance", "profession"), {
    code: "CLASSIFICATION_DOMAIN_INVALID",
    statusCode: 400,
  });
});
