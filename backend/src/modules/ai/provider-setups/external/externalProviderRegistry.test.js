import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { EXTERNAL_PROVIDER_SCANNERS, scanExternalProviderById, scanExternalProviders } from "./externalProviderRegistry.js";
import { scanAllProviderSetups } from "../providerSetupScannerRegistry.js";

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "external-registry-"));
  await writeFile(path.join(root, "package.json"), JSON.stringify({ dependencies: { "groq-sdk": "^1.0.0" } }));
  await writeFile(path.join(root, ".env"), [
    "GROQ_API_KEY=test-groq-value",
    "OPENROUTER_API_KEY=test-openrouter-value",
    "CLOUDFLARE_API_TOKEN=test-cloudflare-value",
    "CLOUDFLARE_ACCOUNT_ID=0123456789abcdef0123456789abcdef",
    "NVIDIA_API_KEY=test-nvidia-value",
    "ZAI_API_KEY=test-zai-value",
    "COHERE_API_KEY=test-cohere-value",
  ].join("\n"));
  for (const directory of ["src/utils", "utils"]) {
    await mkdir(path.join(root, directory), { recursive: true });
    await writeFile(path.join(root, directory, "configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, directory, "testAiProvider.js"), "// fixture");
  }
  return root;
}

test("registry references the six existing scanners", () => {
  assert.deepEqual(EXTERNAL_PROVIDER_SCANNERS.map(({ id }) => id), [
    "groq", "openrouter", "cloudflare-workers-ai", "nvidia-nim", "zai", "cohere",
  ]);
});

test("reports independent statuses and does not expose credential values", async (t) => {
  const backendRoot = await fixture();
  t.after(() => rm(backendRoot, { recursive: true, force: true }));
  const result = await scanExternalProviders({ backendRoot });
  assert.equal(result.summary.total, 6);
  assert.equal(result.summary.scanned, 6);
  assert.equal(result.summary.codeDetected, 6);
  assert.equal(result.summary.configured, 6);
  assert.equal(result.summary.connectionTested, 0);
  assert.equal(result.safety.madeNetworkRequests, false);
  const groq = result.providers.find(({ id }) => id === "groq");
  assert.deepEqual(groq.sdk, { package: "groq-sdk", detected: true });
  assert.deepEqual(groq.status, { codeDetected: true, configured: true, connectionTested: false });
  const serialized = JSON.stringify(result);
  for (const value of [
    "test-groq-value", "test-openrouter-value", "test-cloudflare-value",
    "test-nvidia-value", "test-zai-value", "test-cohere-value",
  ]) assert.equal(serialized.includes(value), false);
});

test("single lookup returns provider and unknown ids are rejected", async (t) => {
  const backendRoot = await fixture();
  t.after(() => rm(backendRoot, { recursive: true, force: true }));
  const result = await scanExternalProviderById("groq", { backendRoot });
  assert.equal(result.id, "groq");
  assert.equal(result.status.configured, true);
  await assert.rejects(scanExternalProviderById("unknown", { backendRoot }), /not found/i);
});

test("existing aggregate scanner remains compatible", async (t) => {
  const backendRoot = await fixture();
  t.after(() => rm(backendRoot, { recursive: true, force: true }));
  const [external, aggregate] = await Promise.all([
    scanExternalProviders({ backendRoot }),
    scanAllProviderSetups({ backendRoot }),
  ]);
  assert.equal(external.providers.length, 6);
  assert.equal(aggregate.scanMode, "read-only");
  assert.ok(Array.isArray(aggregate.setups));
  for (const { id } of external.providers) {
    assert.ok(aggregate.setups.some((setup) => setup.id === id));
  }
  assert.equal(aggregate.safety.madeNetworkRequests, false);
});
