export function createAIUtilityController({ utilityService, scope } = {}) {
  if (!utilityService || typeof utilityService.getCatalog !== "function" || typeof utilityService.execute !== "function") {
    throw new TypeError("AI utility service is required.");
  }

  return Object.freeze({
    catalog(_req, res) {
      return res.status(200).json({
        success: true,
        data: utilityService.getCatalog(scope),
      });
    },

    async execute(req, res, next) {
      try {
        const data = await utilityService.execute({
          scope,
          utilityKey: req.body?.utilityKey,
          actor: req.auth,
          input: req.body?.input,
          conversationMessages: req.body?.conversationMessages ?? [],
          responseLanguage: req.body?.responseLanguage ?? "auto",
        });
        return res.status(200).json({
          success: true,
          message: "AI utility completed successfully.",
          data,
        });
      } catch (error) {
        return next(error);
      }
    },
  });
}
