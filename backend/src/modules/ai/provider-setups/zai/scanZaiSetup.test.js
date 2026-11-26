import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanZaiSetup } from "./scanZaiSetup.js";

test("Z.ai scanner detects known free model and never exposes API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "zai-setup-scan-"));
  const secret = "zai-test-secret-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `ZAI_API_KEY=${secret}\nZAI_MODEL=glm-4.7-flash\n`,
    );
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanZaiSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 6);
    assert.equal(report.environment.apiKey, "present");
    assert.equal(report.environment.model, "glm-4.7-flash");
    assert.equal(
      report.environment.modelFreeStatus,
      "listed_free_check_current_provider_pricing_before_use",
    );
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.status.explicitThinkingModeEnabled, false);
    assert.equal(report.pricing.unlimitedFreeUsage, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Z.ai scanner does not assume unknown or paid models are free", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "zai-setup-scan-"));

  try {
    await writeFile(
      path.join(root, ".env"),
      "ZAI_API_KEY=your_zai_api_key\nZAI_MODEL=glm-5.3-flash\n",
    );
    const report = await scanZaiSetup({ backendRoot: root });

    assert.equal(report.environment.apiKey, "missing_or_placeholder");
    assert.equal(
      report.environment.modelFreeStatus,
      "not_in_known_free_model_allowlist_do_not_assume_free",
    );
    assert.equal(report.status.environmentKeyPresent, false);
    assert.equal(report.status.databaseProviderConfiguration, "not_inspected");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
