export function createPromptOptimizerController({ promptOptimizerService } = {}) {
  if (!promptOptimizerService || typeof promptOptimizerService.optimize !== "function") throw new TypeError("Prompt optimizer service is required.");

  return Object.freeze({
    async optimize(req, res, next) {
      try {
        const data = await promptOptimizerService.optimize(req.body ?? {});
        return res.status(200).json({
          success: true,
          message: data.optimization.mode === "ai" ? "Prompt optimized with Main AI and compacted." : data.optimization.fallbackReason ? "Main AI was unavailable; local compact prompt fallback was generated." : "Local compact prompt generated.",
          data,
        });
      } catch (error) {
        return next(error);
      }
    },
  });
}
