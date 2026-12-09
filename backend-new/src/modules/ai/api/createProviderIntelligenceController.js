export function createProviderIntelligenceController({ intelligenceService } = {}) {
  if (!intelligenceService || typeof intelligenceService.collectAndVerify !== "function" || typeof intelligenceService.listSources !== "function") {
    throw new TypeError("A provider intelligence service is required.");
  }

  return Object.freeze({
    status(_req, res) {
      return res.status(200).json({
        success: true,
        data: {
          sources: intelligenceService.listSources(),
          verificationMode: "independent-verifier-required",
          persistence: "proposal-only",
        },
      });
    },

    async collect(req, res) {
      try {
        const providerId = typeof req.body?.providerId === "string" && req.body.providerId.trim()
          ? req.body.providerId.trim().toLowerCase()
          : null;
        const report = await intelligenceService.collectAndVerify({ providerId });
        return res.status(200).json({ success: true, data: report });
      } catch (error) {
        return res.status(502).json({
          success: false,
          code: error?.code || "PROVIDER_INTELLIGENCE_FAILED",
          message: error?.message || "Provider data collection failed.",
          requestId: req.requestId || null,
        });
      }
    },
  });
}
