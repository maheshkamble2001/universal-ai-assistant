import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanLmStudioSetup } from "./scanLmStudioSetup.js";

test("LM Studio scanner detects compatible local setup without network access", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "lm-studio-setup-scan-"));

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      "LM_STUDIO_BASE_URL=http://127.0.0.1:1234/v1\nLM_STUDIO_MODEL=local-model-id\n",
    );
    for (const file of [
      "utils/providerUrlSecurity.js",
      "utils/configuredProviderRequest.js",
      "utils/testAiProvider.js",
    ]) {
      await writeFile(path.join(root, file), "// fixture");
    }

    const report = await scanLmStudioSetup({ backendRoot: root });

    assert.equal(report.setupNumber, 10);
    assert.equal(report.api.baseUrl, "http://127.0.0.1:1234/v1");
    assert.equal(report.api.chatPath, "/chat/completions");
    assert.equal(report.api.modelsPath, "/models");
    assert.equal(report.environment.model, "local-model-id");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.serverRunning, false);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.application, "free_local_software");
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(report.safety.downloadedModel, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("LM Studio scanner rejects non-loopback URLs", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "lm-studio-setup-scan-"));

  try {
    await writeFile(
      path.join(root, ".env"),
      "LM_STUDIO_BASE_URL=http://192.168.1.25:1234/v1\n",
    );
    const report = await scanLmStudioSetup({ backendRoot: root });

    assert.equal(report.environment.baseUrlStatus, "invalid_or_not_loopback");
    assert.equal(report.api.baseUrl, "invalid_or_not_loopback");
    assert.equal(report.status.serverRunning, false);
    assert.equal(report.safety.madeNetworkRequests, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
