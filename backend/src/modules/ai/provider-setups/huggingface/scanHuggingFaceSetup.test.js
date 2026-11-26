import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { scanHuggingFaceSetup } from "./scanHuggingFaceSetup.js";

test("Hugging Face scanner detects token without exposing it and records limited monthly free credits", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "hf-setup-scan-"));
  const secret = "hf_test_token_must_not_appear";

  try {
    await mkdir(path.join(root, "utils"), { recursive: true });
    await writeFile(path.join(root, ".env"), `HF_TOKEN=${secret}\nHF_MODEL=deepseek-ai/DeepSeek-V4.1-Flash\n`);
    await writeFile(path.join(root, "utils/configuredProviderRequest.js"), "// fixture");
    await writeFile(path.join(root, "utils/testAiProvider.js"), "// fixture");

    const report = await scanHuggingFaceSetup({ backendRoot: root });
    const serialized = JSON.stringify(report);

    assert.equal(report.setupNumber, 9);
    assert.equal(report.environment.token, "present");
    assert.equal(report.environment.model, "deepseek-ai/DeepSeek-V4.1-Flash");
    assert.equal(report.status.codeDetected, true);
    assert.equal(report.status.connectionTested, false);
    assert.equal(report.pricing.freeAccountIncludedMonthlyCreditsUsd, 0.10);
    assert.equal(report.pricing.freeAccountCreditsSubjectToChange, true);
    assert.equal(report.pricing.classificationForFreeAccount, "FREE_LIMITED_MONTHLY_CREDITS");
    assert.equal(report.safety.madeNetworkRequests, false);
    assert.equal(serialized.includes(secret), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Hugging Face scanner ignores placeholder token and leaves model unselected", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "hf-setup-scan-"));

  try {
    await writeFile(path.join(root, ".env"), "HF_TOKEN=your_hf_token\n");
    const report = await scanHuggingFaceSetup({ backendRoot: root });

    assert.equal(report.environment.token, "missing_or_placeholder");
    assert.equal(report.environment.model, "not_set");
    assert.equal(report.status.environmentTokenPresent, false);
    assert.equal(report.status.billingStatusChecked, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
