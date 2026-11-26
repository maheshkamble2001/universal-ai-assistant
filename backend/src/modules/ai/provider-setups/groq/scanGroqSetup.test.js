import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanGroqSetup } from "./scanGroqSetup.js";

test("Groq scanner detects generic transport and redacts the API key", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "groq-setup-scan-"));
  const secret = "groq-test-secret-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(path.join(root, ".env"), `GROQ_API_KEY=${secret}\\nGROQ_MODEL=openai/gpt-oss-20b\\n`);
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanGroqSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 2);
    assert.equal(report.environment.apiKey, "present");
    assert.equal(report.environment.model, "openai/gpt-oss-20b");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.unlimitedFreeUsage, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Groq scanner reports missing key without treating it as configured", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "groq-setup-scan-"));

  try {
    await writeFile(path.join(root, ".env"), "GROQ_API_KEY=\\n");
    const report = await scanGroqSetup({ backendRoot: root });

    assert.equal(report.environment.apiKey, "missing_or_placeholder");
    assert.equal(report.status.environmentKeyPresent, false);
    assert.equal(report.status.databaseProviderConfiguration, "not_inspected");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
