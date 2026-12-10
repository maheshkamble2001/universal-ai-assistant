import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanGeminiSetup } from "./scanGeminiSetup.js";

test("Gemini setup scanner reports configuration without exposing the API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "gemini-setup-scan-"));
  const secret = "test-secret-value-must-not-appear";

  try {
    await mkdir(path.join(root, "src/modules/ai/services"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `GEMINI_API_KEY=${secret}\nGEMINI_MODEL=gemini-test-model\nKNOWLEDGE_EMBEDDINGS_ENABLED=false\n`,
    );
    await writeFile(
      path.join(root, "package.json"),
      JSON.stringify({ dependencies: { "@google/genai": "^2.31.0" } }),
    );
    await writeFile(
      path.join(root, "src/modules/ai/services/aiProviderOrchestrator.js"),
      "// test fixture",
    );

    const report = await scanGeminiSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 1);
    assert.equal(report.setupName, "Setup 1 - Google Gemini");
    assert.equal(report.environment.apiKey, "present");
    assert.equal(report.environment.model, "gemini-test-model");
    assert.equal(report.integration.sdkVersion, "^2.31.0");
    assert.equal(report.status.configured, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Gemini setup scanner treats a missing key as not configured", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "gemini-setup-scan-"));

  try {
    await writeFile(path.join(root, ".env"), "GEMINI_API_KEY=\n");
    const report = await scanGeminiSetup({ backendRoot: root });

    assert.equal(report.environment.apiKey, "missing_or_placeholder");
    assert.equal(report.status.configured, false);
    assert.equal(report.status.chatTested, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
