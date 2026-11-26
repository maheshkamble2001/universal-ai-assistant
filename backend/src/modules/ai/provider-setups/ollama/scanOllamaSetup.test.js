import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanOllamaSetup } from "./scanOllamaSetup.js";

test("Ollama scanner detects local integration without API key or network access", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ollama-setup-scan-"));

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      "OLLAMA_BASE_URL=http://127.0.0.1:11434/v1\nOLLAMA_MODEL=llama3.2:1b\n",
    );
    for (const file of [
      "utils/providerUrlSecurity.js",
      "utils/configuredProviderRequest.js",
      "utils/testAiProvider.js",
    ]) {
      await writeFile(path.join(root, file), "// fixture");
    }

    const report = await scanOllamaSetup({ backendRoot: root });

    assert.equal(report.setupNumber, 8);
    assert.equal(report.api.baseUrl, "http://127.0.0.1:11434/v1");
    assert.equal(report.api.authentication, "none_for_local_server");
    assert.equal(report.environment.model, "llama3.2:1b");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.localServerRunning, false);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.software, "free_local_software");
    assert.equal(report.safety.apiKeyRequired, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(report.safety.downloadedModel, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Ollama scanner flags non-loopback custom URLs", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ollama-setup-scan-"));

  try {
    await writeFile(
      path.join(root, ".env"),
      "OLLAMA_BASE_URL=http://192.168.1.20:11434/v1\n",
    );
    const report = await scanOllamaSetup({ backendRoot: root });

    assert.equal(report.environment.baseUrlStatus, "invalid_or_not_loopback");
    assert.equal(report.api.baseUrl, "invalid_or_not_loopback");
    assert.equal(report.status.localServerRunning, false);
    assert.equal(report.safety.madeNetworkRequests, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
