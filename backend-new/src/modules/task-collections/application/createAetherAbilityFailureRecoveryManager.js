const RETRYABLE_ERROR_CODES = new Set([
  "AI_PROVIDER_TIMEOUT",
  "AI_UPSTREAM_TIMEOUT",
  "ECONNRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
]);

const NON_RETRYABLE_ERROR_CODES = new Set([
  "AETHER_OUTPUT_QUALITY_REJECTED",
  "ABILITY_OUTPUT_QUALITY_REJECTED",
  "AETHER_OPTIONAL_ABILITY_INPUT_INVALID",
  "AETHER_ABILITY_INPUT_INVALID",
  "AETHER_ABILITY_OUTPUT_INVALID",
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "RATE_LIMITED",
]);

export function createAetherAbilityFailureRecoveryManager({ maxAttempts = 2 } = {}) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3) {
    throw new TypeError("Aether recovery maxAttempts must be an integer between 1 and 3.");
  }

  return Object.freeze({
    maxAttempts,
    classify(error) {
      const code = typeof error?.code === "string" ? error.code : "UNKNOWN_ERROR";
      if (NON_RETRYABLE_ERROR_CODES.has(code) || error?.sideEffectsPossible === true || error?.externalActionsPerformed === true) {
        return Object.freeze({ category: "NON_RETRYABLE", retryable: false, reason: "The failure is unsafe or explicitly non-retryable." });
      }
      if (RETRYABLE_ERROR_CODES.has(code)) {
        return Object.freeze({ category: "TRANSIENT_PROVIDER_OR_NETWORK", retryable: true, reason: "A known transient provider or network failure occurred." });
      }
      if (Number.isInteger(error?.statusCode) && error.statusCode >= 500 && error.statusCode <= 599 && error?.retrySafe === true) {
        return Object.freeze({ category: "TRANSIENT_SERVER", retryable: true, reason: "The service explicitly marked this server failure as retry-safe." });
      }
      return Object.freeze({ category: "UNKNOWN_OR_PERMANENT", retryable: false, reason: "Unknown failures are not retried automatically." });
    },
    decide({ error, attempt = 1 } = {}) {
      if (!Number.isInteger(attempt) || attempt < 1) throw new TypeError("Recovery attempt must be a positive integer.");
      const classification = this.classify(error);
      const retry = classification.retryable && attempt < maxAttempts;
      return Object.freeze({
        ...classification,
        attempt,
        maxAttempts,
        retry,
        nextAttempt: retry ? attempt + 1 : null,
        humanReviewRequired: !retry,
      });
    },
  });
}
