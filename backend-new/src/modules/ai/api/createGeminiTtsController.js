export function createGeminiTtsController({ ttsService } = {}) {
  if (!ttsService || typeof ttsService.generateSpeech !== "function") {
    throw new TypeError("Gemini TTS service is required.");
  }

  return Object.freeze({
    status(_req, res) {
      return res.status(200).json({ success: true, data: ttsService.getStatus() });
    },

    async synthesize(req, res) {
      try {
        const result = await ttsService.generateSpeech({
          model: req.body?.model,
          text: req.body?.text,
          voiceName: req.body?.voiceName,
          style: req.body?.style,
          signal: req.signal,
        });
        res.set("Content-Type", result.mimeType || "audio/wav");
        res.set("Content-Length", String(result.audioBuffer.length));
        res.set("Content-Disposition", "inline; filename=gemini-tts-audio.wav");
        res.set("X-AI-Provider", result.providerId);
        res.set("X-AI-Model", result.model);
        res.set("X-AI-Voice", result.voiceName);
        return res.status(200).send(result.audioBuffer);
      } catch (error) {
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 599 ? status : 502;
        return res.status(safeStatus).json({
          success: false,
          message: error?.message || "Gemini TTS could not complete the request.",
          code: error?.code || "GEMINI_TTS_REQUEST_FAILED",
          requestId: req.requestId || null,
        });
      }
    },

    async testConnection(req, res) {
      try {
        const data = await ttsService.testConnection({ model: req.body?.model });
        return res.status(200).json({ success: true, data });
      } catch (error) {
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 599 ? status : 502;
        return res.status(safeStatus).json({
          success: false,
          message: error?.message || "Gemini TTS connection test failed.",
          code: error?.code || "GEMINI_TTS_TEST_FAILED",
          requestId: req.requestId || null,
        });
      }
    },
  });
}
