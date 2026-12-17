const TOKENS_PER_MILLION = 1_000_000;

export function estimateProviderUsageCost({ usage, usageSegments = null, pricing } = {}) {
  const segments = Array.isArray(usageSegments) && usageSegments.length ? usageSegments : [usage];
  if (!pricing || !Number.isFinite(Number(pricing.inputPerMillionTokens)) || !Number.isFinite(Number(pricing.outputPerMillionTokens))) {
    return Object.freeze({ available: false, reason: "MODEL_PRICING_UNAVAILABLE", currency: pricing?.currency ?? null, estimatedCost: null });
  }
  const threshold = Number(pricing.promptThresholdTokens);
  let inputTokens = 0;
  let outputTokens = 0;
  let inputCost = 0;
  let outputCost = 0;
  let missingUsage = false;
  let usedOverThreshold = false;
  let usedStandard = false;

  for (const segment of segments) {
    const segmentInput = Number(segment?.inputTokens ?? segment?.input_tokens);
    const segmentOutput = Number(segment?.outputTokens ?? segment?.output_tokens);
    if (!Number.isFinite(segmentInput) || segmentInput < 0 || !Number.isFinite(segmentOutput) || segmentOutput < 0) {
      missingUsage = true;
      break;
    }
    const overThreshold = Number.isFinite(threshold) && threshold > 0 && segmentInput > threshold;
    usedOverThreshold ||= overThreshold;
    usedStandard ||= !overThreshold;
    const inputRate = overThreshold && Number.isFinite(Number(pricing.inputPerMillionTokensOverThreshold))
      ? Number(pricing.inputPerMillionTokensOverThreshold) : Number(pricing.inputPerMillionTokens);
    const outputRate = overThreshold && Number.isFinite(Number(pricing.outputPerMillionTokensOverThreshold))
      ? Number(pricing.outputPerMillionTokensOverThreshold) : Number(pricing.outputPerMillionTokens);
    inputTokens += segmentInput;
    outputTokens += segmentOutput;
    inputCost += segmentInput * inputRate / TOKENS_PER_MILLION;
    outputCost += segmentOutput * outputRate / TOKENS_PER_MILLION;
  }

  if (missingUsage) {
    return Object.freeze({ available: false, reason: "TOKEN_USAGE_UNAVAILABLE", currency: pricing.currency ?? null, estimatedCost: null });
  }
  return Object.freeze({
    available: true,
    currency: String(pricing.currency ?? "USD").toUpperCase(),
    inputTokens,
    outputTokens,
    inputCost: Number(inputCost.toFixed(12)),
    outputCost: Number(outputCost.toFixed(12)),
    estimatedCost: Number((inputCost + outputCost).toFixed(12)),
    pricingTier: usedOverThreshold && usedStandard ? "mixed" : usedOverThreshold ? "over-prompt-threshold" : "standard",
    pricingBasis: segments.length > 1 ? "per-request-usage-segments" : "single-request",
    promptThresholdTokens: Number.isFinite(threshold) ? threshold : null,
    pricingEffectiveDate: pricing.effectiveDate ?? null,
    pricingSource: pricing.source ?? null,
    note: "Estimate applies prompt-length pricing per request and excludes cache discounts, batch discounts, tool charges, taxes and provider-specific adjustments.",
  });
}
