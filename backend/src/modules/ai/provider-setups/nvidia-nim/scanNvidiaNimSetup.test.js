import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanNvidiaNimSetup } from "./scanNvidiaNimSetup.js";

test("NVIDIA NIM scanner detects setup without exposing the API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "nvidia-nim-setup-"));
  const secret = "nvidia-test-secret-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `NVIDIA_API_KEY=${secret}\nNVIDIA_MODEL=openai/gpt-oss-20b\n`,
    );
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanNvidiaNimSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 5);
    assert.equal(report.environment.apiKey, "present");
    assert.equal(report.environment.model, "openai/gpt-oss-20b");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.status.genericModelsEndpointVerified, false);
    assert.equal(report.pricing.productionEntitlementRequired, true);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("NVIDIA NIM scanner reports missing key and model", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "nvidia-nim-setup-"));

  try {
    await writeFile(path.join(root, ".env"), "NVIDIA_API_KEY=your_nvidia_api_key\n");
    const report = await scanNvidiaNimSetup({ backendRoot: root });

    assert.equal(report.environment.apiKey, "missing_or_placeholder");
    assert.equal(report.environment.model, "not_set");
    assert.equal(report.status.environmentKeyPresent, false);
    assert.equal(report.status.databaseProviderConfiguration, "not_inspected");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
