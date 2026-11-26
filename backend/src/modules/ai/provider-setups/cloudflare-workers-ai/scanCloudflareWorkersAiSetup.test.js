import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanCloudflareWorkersAiSetup } from "./scanCloudflareWorkersAiSetup.js";

test("Cloudflare scanner detects configured values without exposing the token", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "cloudflare-ai-setup-"));
  const token = "cloudflare-test-token-must-not-appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(
      path.join(root, ".env"),
      `CLOUDFLARE_ACCOUNT_ID=0123456789abcdef0123456789abcdef\nCLOUDFLARE_API_TOKEN=${token}\nCLOUDFLARE_AI_MODEL=@cf/zai-org/glm-4.7-flash\n`,
    );
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanCloudflareWorkersAiSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 4);
    assert.equal(report.environment.accountId, "present");
    assert.equal(report.environment.apiToken, "present");
    assert.equal(report.environment.model, "@cf/zai-org/glm-4.7-flash");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.freeAllocation, "10000_neurons_per_day");
    assert.equal(report.pricing.unlimitedFreeUsage, false);
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(token), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Cloudflare scanner does not accept placeholder or malformed account values", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "cloudflare-ai-setup-"));

  try {
    await writeFile(
      path.join(root, ".env"),
      "CLOUDFLARE_ACCOUNT_ID=YOUR_ACCOUNT_ID\nCLOUDFLARE_API_TOKEN=your_cloudflare_api_token\n",
    );
    const report = await scanCloudflareWorkersAiSetup({ backendRoot: root });

    assert.equal(report.environment.accountId, "missing_or_placeholder");
    assert.equal(report.environment.apiToken, "missing_or_placeholder");
    assert.equal(report.environment.model, "not_set");
    assert.equal(report.status.environmentValuesPresent, false);
    assert.equal(report.status.databaseProviderConfiguration, "not_inspected");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
