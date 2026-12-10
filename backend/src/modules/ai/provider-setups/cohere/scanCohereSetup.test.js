import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanCohereSetup } from "./scanCohereSetup.js";

test("Cohere scanner detects trial setup without exposing API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "cohere-setup-scan-"));
  const secret = "cohere-test-secret-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `COHERE_API_KEY=${secret}\nCOHERE_MODEL=command-a-plus-05-2026\n`,
    );
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanCohereSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 7);
    assert.equal(report.environment.apiKey, "present");
    assert.equal(report.environment.model, "command-a-plus-05-2026");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.status.reasoningEffortSentByCurrentTransport, false);
    assert.equal(report.pricing.classification, "FREE_TRIAL");
    assert.equal(report.pricing.trialCallsPerMonth, 1000);
    assert.equal(report.pricing.productionOrCommercialUseAllowedForTrialKey, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Cohere scanner rejects placeholder key and marks unknown model cautiously", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "cohere-setup-scan-"));

  try {
    await writeFile(
      path.join(root, ".env"),
      "COHERE_API_KEY=your_cohere_api_key\nCOHERE_MODEL=some-future-model\n",
    );
    const report = await scanCohereSetup({ backendRoot: root });

    assert.equal(report.environment.apiKey, "missing_or_placeholder");
    assert.equal(
      report.environment.modelDocumentationStatus,
      "not_in_documented_example_set_check_cohere_model_docs",
    );
    assert.equal(report.status.environmentKeyPresent, false);
    assert.equal(report.status.databaseProviderConfiguration, "not_inspected");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
