import test from "node:test";
import assert from "node:assert/strict";
import { estimateProviderUsageCost } from "./estimateProviderUsageCost.js";

const pricing = {
  currency: "USD",
  inputPerMillionTokens: 0.1,
  outputPerMillionTokens: 0.5,
  inputPerMillionTokensOverThreshold: 0.5,
  outputPerMillionTokensOverThreshold: 2.5,
  promptThresholdTokens: 100000,
  effectiveDate: "2026-10-07",
};

test("estimates base-tier model cost from actual token usage", () => {
  const result = estimateProviderUsageCost({ usage: { inputTokens: 10000, outputTokens: 20000 }, pricing });
  assert.equal(result.available, true);
  assert.equal(result.inputCost, 0.001);
  assert.equal(result.outputCost, 0.01);
  assert.equal(result.estimatedCost, 0.011);
  assert.equal(result.pricingTier, "standard");
});

test("uses the higher prompt pricing tier above the model threshold", () => {
  const result = estimateProviderUsageCost({ usage: { inputTokens: 100001, outputTokens: 20000 }, pricing });
  assert.equal(result.inputCost, 0.0500005);
  assert.equal(result.outputCost, 0.05);
  assert.equal(result.pricingTier, "over-prompt-threshold");
});

test("applies prompt-length pricing separately to each provider request", () => {
  const result = estimateProviderUsageCost({
    usage: { inputTokens: 120000, outputTokens: 20000 },
    usageSegments: [
      { inputTokens: 60000, outputTokens: 10000 },
      { inputTokens: 60000, outputTokens: 10000 },
    ],
    pricing,
  });
  assert.equal(result.inputCost, 0.012);
  assert.equal(result.outputCost, 0.01);
  assert.equal(result.estimatedCost, 0.022);
  assert.equal(result.pricingTier, "standard");
  assert.equal(result.pricingBasis, "per-request-usage-segments");
});

test("does not invent a price when model pricing is unavailable", () => {
  const result = estimateProviderUsageCost({ usage: { inputTokens: 1, outputTokens: 1 } });
  assert.equal(result.available, false);
  assert.equal(result.estimatedCost, null);
});

test("does not estimate cost without actual token usage", () => {
  const result = estimateProviderUsageCost({ usage: null, pricing });
  assert.equal(result.available, false);
  assert.equal(result.reason, "TOKEN_USAGE_UNAVAILABLE");
});
