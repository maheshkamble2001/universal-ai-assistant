const TOKENS_PER_MILLION = 1_000_000;

export function estimateProviderUsageCost({ usage, pricing } = {}) {
  const inputTokens = Number(usage?.inputTokens ?? usage?.input_tokens);
  const outputTokens = Number(usage?.outputTokens ?? usage?.output_tokens);
  if (!Number.isFinite(inputTokens) || inputTokens < 0 || !Number.isFinite(outputTokens) || outputTokens < 0) {
    return Object.freeze({ available: false, reason: "TOKEN_USAGE_UNAVAILABLE", currency: pricing?.currency ?? null, estimatedCost: null });
  }
  if (!pricing || !Number.isFinite(Number(pricing.inputPerMillionTokens)) || !Number.isFinite(Number(pricing.outputPerMillionTokens))) {
    return Object.freeze({ available: false, reason: "MODEL_PRICING_UNAVAILABLE", currency: pricing?.currency ?? null, estimatedCost: null });
  }
  const threshold = Number(pricing.promptThresholdTokens);
  const overThreshold = Number.isFinite(threshold) && threshold > 0 && inputTokens > threshold;
  const inputRate = overThreshold && Number.isFinite(Number(pricing.inputPerMillionTokensOverThreshold))
    ? Number(pricing.inputPerMillionTokensOverThreshold) : Number(pricing.inputPerMillionTokens);
  const outputRate = overThreshold && Number.isFinite(Number(pricing.outputPerMillionTokensOverThreshold))
    ? Number(pricing.outputPerMillionTokensOverThreshold) : Number(pricing.outputPerMillionTokens);
  const inputCost = inputTokens * inputRate / TOKENS_PER_MILLION;
  const outputCost = outputTokens * outputRate / TOKENS_PER_MILLION;
  return Object.freeze({
    available: true,
    currency: String(pricing.currency ?? "USD").toUpperCase(),
    inputCost: Number(inputCost.toFixed(12)),
    outputCost: Number(outputCost.toFixed(12)),
    estimatedCost: Number((inputCost + outputCost).toFixed(12)),
    pricingTier: overThreshold ? "over-prompt-threshold" : "standard",
    promptThresholdTokens: Number.isFinite(threshold) ? threshold : null,
    pricingEffectiveDate: pricing.effectiveDate ?? null,
    pricingSource: pricing.source ?? null,
    note: "Estimate excludes cache discounts, batch discounts, tool charges, taxes and provider-specific adjustments.",
  });
}
