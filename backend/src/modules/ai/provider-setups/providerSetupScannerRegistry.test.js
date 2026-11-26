import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanAllProviderSetups, PROVIDER_SETUP_SCANNERS } from "./providerSetupScannerRegistry.js";

test("aggregate scanner includes every active free/local setup and preserves separate Gemini entries", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "provider-setup-registry-"));

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await mkdir(path.join(root, "src/modules/ai/services"), { recursive: true });
    await writeFile(path.join(root, "src/modules/ai/services/aiProviderOrchestrator.js"), "// fixture");
    await writeFile(path.join(root, "src/modules/ai/services/knowledgeEmbeddingService.js"), "// fixture");
    await writeFile(path.join(root, "testGemini.js"), "// fixture");
    await writeFile(path.join(root, "package.json"), JSON.stringify({ dependencies: { "@google/genai": "2.31.0" } }));
    await writeFile(path.join(root, "utils/providerUrlSecurity.js"), "// fixture");
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanAllProviderSetups({ backendRoot: root });
    const ids = report.setups.map((item) => item.id);

    assert.equal(report.summary.total, PROVIDER_SETUP_SCANNERS.length);
    assert.equal(report.summary.total, 11);
    assert.equal(ids.includes("google-gemini-chat"), true);
    assert.equal(ids.includes("google-gemini-embeddings"), true);
    assert.equal(ids.includes("huggingface"), false);
    assert.equal(report.setups.every((item) => item.scanStatus !== "SCAN_FAILED"), true);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(report.safety.secretValuesReturned, false);
    assert.equal(report.summary.skipped, 3);
    assert.equal(report.summary.deferred, 3);
    assert.equal(report.setups.find((item) => item.id === "openrouter").scanStatus, "SKIPPED_BY_ADMIN");
    assert.equal(report.setups.find((item) => item.id === "ollama").scanStatus, "DEFERRED_SYSTEM_AI_TESTING");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("aggregate scanner reports individual scanner failures without failing entire inventory", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "provider-setup-registry-empty-"));

  try {
    const report = await scanAllProviderSetups({ backendRoot: root });
    assert.equal(report.summary.total, 11);
    assert.equal(report.summary.scanned + report.summary.failed, 11);
    assert.equal(report.setups.every((item) => item.id !== "huggingface"), true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
