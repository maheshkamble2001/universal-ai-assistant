/**
 * Adds best-effort usage telemetry around real generation calls. Provider
 * selection and fallback behavior remain owned by the original registry.
 */
export function createProviderUsageTrackedRegistry({ registry, telemetry, now = () => Date.now(), logger = console } = {}) {
  if (!registry || typeof registry.executeModel !== "function" || typeof registry.listModels !== "function") {
    throw new TypeError("A provider registry with listModels() and executeModel() is required.");
  }
  if (!telemetry || typeof telemetry.record !== "function") {
    throw new TypeError("Provider usage telemetry is required.");
  }

  async function recordSafely(entry) {
    try {
      await telemetry.record(entry);
    } catch (error) {
      // Telemetry is observability only; it must never change generation outcomes.
      logger.warn?.("provider.usage.telemetry_write_failed", {
        providerId: entry.providerId,
        code: error?.code || "TELEMETRY_WRITE_FAILED",
      });
    }
  }

  return Object.freeze({
    listModels: (...args) => registry.listModels(...args),
    ...(typeof registry.listProviders === "function"
      ? { listProviders: (...args) => registry.listProviders(...args) }
      : {}),
    executeModel: async (providerId, modelKey, input = {}) => {
      const startedAt = now();
      try {
        const result = await registry.executeModel(providerId, modelKey, input);
        await recordSafely({
          providerId, modelKey, success: true,
          latencyMs: Math.max(0, now() - startedAt),
          usage: result?.usage ?? null,
        });
        return result;
      } catch (error) {
        await recordSafely({
          providerId, modelKey, success: false,
          latencyMs: Math.max(0, now() - startedAt),
          statusCode: error?.status ?? error?.statusCode ?? null,
        });
        throw error;
      }
    },
  });
}
