const SAFE_ERRORS = new Map([
  ["GOOGLE_AI_MODEL_UNKNOWN", 404],
  ["GOOGLE_AI_MODEL_NOT_CALLABLE", 409],
  ["GEMINI_API_KEY_MISSING", 503],
  ["GOOGLE_AI_CAPABILITY_MISMATCH", 400],
]);

function sendError(res, error, req) {
  const status = SAFE_ERRORS.get(error?.code) ?? 502;
  return res.status(status).json({
    success: false,
    message: error?.message || "Google AI request failed.",
    code: error?.code || "GOOGLE_AI_REQUEST_FAILED",
    requestId: req.requestId || null,
  });
}

export function createGoogleAIModelController({ registry } = {}) {
  if (!registry || typeof registry.list !== "function" || typeof registry.get !== "function") {
    throw new TypeError("Google AI model registry is required.");
  }

  return Object.freeze({
    list(_req, res) {
      return res.status(200).json({ success: true, data: registry.list() });
    },

    status(req, res) {
      const setup = registry.get(req.params.modelKey);
      if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
      return res.status(200).json({ success: true, data: setup.getStatus() });
    },

    async test(req, res) {
      try {
        const setup = registry.get(req.params.modelKey);
        if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
        return res.status(200).json({ success: true, data: await setup.testConnection() });
      } catch (error) {
        return sendError(res, error, req);
      }
    },

    async generate(req, res) {
      try {
        const setup = registry.get(req.params.modelKey);
        if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
        const data = await setup.generateContent({
          contents: req.body?.contents,
          generationConfig: req.body?.generationConfig,
        });
        return res.status(200).json({ success: true, data });
      } catch (error) {
        return sendError(res, error, req);
      }
    },

    async speech(req, res) {
      try {
        const setup = registry.get(req.params.modelKey);
        if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
        const data = await setup.generateSpeech({ text: req.body?.text, voiceName: req.body?.voiceName });
        return res.status(200).json({ success: true, data });
      } catch (error) {
        return sendError(res, error, req);
      }
    },

    async embeddings(req, res) {
      try {
        const setup = registry.get(req.params.modelKey);
        if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
        const data = await setup.embedContent({
          contents: req.body?.contents,
          taskType: req.body?.taskType,
          outputDimensionality: req.body?.outputDimensionality,
        });
        return res.status(200).json({ success: true, data });
      } catch (error) {
        return sendError(res, error, req);
      }
    },

    async liveHandshake(req, res) {
      let session;
      try {
        const setup = registry.get(req.params.modelKey);
        if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
        session = await setup.connectLive({
          config: req.body?.config ?? {},
          callbacks: {},
        });
        await session.close();
        return res.status(200).json({
          success: true,
          data: { connected: true, sessionClosed: true, note: "Handshake verified. Real-time media streaming requires a persistent client session." },
        });
      } catch (error) {
        try { await session?.close?.(); } catch {}
        return sendError(res, error, req);
      }
    },

    async musicHandshake(req, res) {
      let session;
      try {
        const setup = registry.get(req.params.modelKey);
        if (!setup) return res.status(404).json({ success: false, code: "GOOGLE_AI_MODEL_UNKNOWN", message: "Google AI model was not found." });
        session = await setup.connectMusic();
        await session.close();
        return res.status(200).json({
          success: true,
          data: { connected: true, sessionClosed: true, note: "Lyria Realtime handshake verified. Audio streaming requires a persistent WebSocket session." },
        });
      } catch (error) {
        try { await session?.close?.(); } catch {}
        return sendError(res, error, req);
      }
    },
  });
}
