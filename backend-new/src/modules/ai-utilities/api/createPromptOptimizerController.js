export function createPromptOptimizerController({ promptOptimizerService } = {}) {
  if (!promptOptimizerService || typeof promptOptimizerService.optimize !== "function") {
    throw new TypeError("Prompt optimizer service is required.");
  }

  return Object.freeze({
    optimize(req, res, next) {
      try {
        const data = promptOptimizerService.optimize(req.body ?? {});
        return res.status(200).json({
          success: true,
          message: "Compact prompt generated without an AI model call.",
          data,
        });
      } catch (error) {
        return next(error);
      }
    },
  });
}
