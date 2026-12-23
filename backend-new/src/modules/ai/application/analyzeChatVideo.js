async function recordSafely(recordEvent, action, outcome, details = {}) {
  try { await recordSafely(recordEvent, action, outcome, details); }
  catch { /* video lifecycle audit must never interrupt Chat AI */ }
}

export async function analyzeChatVideo({
  video,
  mainAIService,
  responseLanguage = "auto",
  recordEvent = async () => {},
  startedAt = Date.now(),
} = {}) {
  if (!video) return null;
  if (!mainAIService || typeof mainAIService.analyzeVideo !== "function") {
    throw new TypeError("Main AI video analysis service is required.");
  }

  await recordSafely(recordEvent, "ai.chat.video.analysis_started", "STARTED", {
    fileName: video.fileName,
    mimeType: video.mimeType,
    sizeBytes: video.sizeBytes,
  });
  try {
    const analysis = await mainAIService.analyzeVideo({
      data: video.data,
      mimeType: video.mimeType,
      responseLanguage,
    });
    const document = {
      fileName: video.fileName,
      mimeType: "text/plain",
      text: analysis.analysis,
      inputType: "video_analysis",
    };
    await recordSafely(recordEvent, "ai.chat.video.analysis_extracted", "SUCCESS", {
      fileName: video.fileName,
      analysisCharacters: analysis.analysis.length,
      provider: analysis.provider,
      model: analysis.model,
      durationMs: Date.now() - startedAt,
    });
    return { analysis: analysis.analysis, document };
  } catch (error) {
    await recordSafely(recordEvent, "ai.chat.video.analysis_failed", "FAILURE", {
      fileName: video.fileName,
      code: error?.code || "AI_VIDEO_ANALYSIS_FAILED",
      durationMs: Date.now() - startedAt,
    });
    throw error;
  }
}
