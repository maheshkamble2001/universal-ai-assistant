import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanLocalAiSetup } from "./scanLocalAiSetup.js";

test("LocalAI scanner detects compatible local setup and never exposes API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "localai-setup-scan-"));
  const secret = "localai-test-secret-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `LOCALAI_BASE_URL=http://127.0.0.1:8080/v1\nLOCALAI_MODEL=local-model-id\nLOCALAI_API_KEY=${secret}\n`,
    );
    for (const file of [
      "utils/providerUrlSecurity.js",
      "utils/configuredProviderRequest.js",
      "utils/testAiProvider.js",
    ]) {
      await writeFile(path.join(root, file), "// fixture");
    }

    const report = await scanLocalAiSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 11);
    assert.equal(report.api.baseUrl, "http://127.0.0.1:8080/v1");
    assert.equal(report.api.chatPath, "/chat/completions");
    assert.equal(report.environment.model, "local-model-id");
    assert.equal(report.environment.apiKey, "present_but_not_used_by_generic_local_transport");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.serverRunning, false);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.softwareLicense, "MIT_open_source");
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("LocalAI scanner rejects non-loopback base URLs", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "localai-setup-scan-"));

  try {
    await writeFile(
      path.join(root, ".env"),
      "LOCALAI_BASE_URL=http://192.168.1.50:8080/v1\n",
    );
    const report = await scanLocalAiSetup({ backendRoot: root });

    assert.equal(report.environment.baseUrlStatus, "invalid_or_not_loopback");
    assert.equal(report.api.baseUrl, "invalid_or_not_loopback");
    assert.equal(report.status.serverRunning, false);
    assert.equal(report.safety.madeNetworkRequests, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
