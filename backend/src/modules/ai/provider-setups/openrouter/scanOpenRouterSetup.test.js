import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanOpenRouterSetup } from "./scanOpenRouterSetup.js";

test("OpenRouter scanner detects transport and redacts the API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "openrouter-setup-scan-"));
  const secret = "openrouter-test-secret-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `OPENROUTER_API_KEY=${secret}\nOPENROUTER_MODEL=some-provider/some-model:free\n`,
    );
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanOpenRouterSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 3);
    assert.equal(report.environment.apiKey, "present");
    assert.equal(report.environment.model, "some-provider/some-model:free");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.unlimitedFreeUsage, false);
    assert.equal(report.safety.paidFallbackConfigured, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("OpenRouter scanner reports missing key and no selected model", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "openrouter-setup-scan-"));

  try {
    await writeFile(path.join(root, ".env"), "OPENROUTER_API_KEY=\n");
    const report = await scanOpenRouterSetup({ backendRoot: root });

    assert.equal(report.environment.apiKey, "missing_or_placeholder");
    assert.equal(report.environment.model, "not_set");
    assert.equal(report.status.environmentKeyPresent, false);
    assert.equal(report.status.databaseProviderConfiguration, "not_inspected");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
