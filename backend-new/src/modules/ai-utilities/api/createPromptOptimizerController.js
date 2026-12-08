export function createPromptOptimizerController({ promptOptimizerService } = {}) {
  if (!promptOptimizerService || typeof promptOptimizerService.optimize !== "function") throw new TypeError("Prompt optimizer service is required.");

  return Object.freeze({
    async optimize(req, res, next) {
      try {
        const data = await promptOptimizerService.optimize(req.body ?? {});
        return res.status(200).json({
          success: true,
          message: data.optimization.mode === "ai" ? "Prompt optimized with Main AI and compacted." : "Local compact prompt generated; Main AI fallback was used.",
          data,
        });
      } catch (error) {
        return next(error);
      }
    },
  });
}
