export function createMainAIController({ mainAIService } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI service is required.");
  }

  return Object.freeze({
    async status(_req, res) {
      try {
        return res.status(200).json({
          success: true,
          data: await mainAIService.getStatus(),
        });
      } catch {
        return res.status(503).json({
          success: false,
          message: "Main AI status is temporarily unavailable.",
          code: "AI_STATUS_UNAVAILABLE",
        });
      }
    },

    async chat(req, res) {
      try {
        const data = await mainAIService.generate({
          message: req.body?.message,
          conversationMessages: req.body?.conversationMessages ?? [],
          responseLanguage: req.body?.responseLanguage ?? "auto",
          maxOutputTokens: req.body?.maxOutputTokens,
          thinkingLevel: req.body?.thinkingLevel,
          mode: req.body?.mode ?? "main",
        });
        return res.status(200).json({
          success: true,
          message: "Main AI response generated successfully.",
          data,
        });
      } catch (error) {
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 599 ? status : 502;
        return res.status(safeStatus).json({
          success: false,
          message: error?.message || "Main AI could not complete the request.",
          code: error?.code || "AI_REQUEST_FAILED",
          requestId: req.requestId || null,
        });
      }
    },
  });
}
