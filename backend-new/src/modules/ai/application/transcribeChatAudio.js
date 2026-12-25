async function recordSafely(recordEvent, action, outcome, details = {}) {
  try { await recordEvent(action, outcome, details); }
  catch { /* audio lifecycle audit must never interrupt Chat AI */ }
}

export async function transcribeChatAudio({
  audio,
  mainAIService,
  responseLanguage = "auto",
  recordEvent = async () => {},
  startedAt = Date.now(),
} = {}) {
  if (!audio) return null;
  if (!mainAIService || typeof mainAIService.transcribeAudio !== "function") {
    throw new TypeError("Main AI audio transcription service is required.");
  }

  await recordSafely(recordEvent, "ai.chat.audio.transcription_started", "STARTED", {
    fileName: audio.fileName,
    mimeType: audio.mimeType,
    sizeBytes: audio.sizeBytes,
  });
  try {
    const transcription = await mainAIService.transcribeAudio({
      data: audio.data,
      mimeType: audio.mimeType,
      fileName: audio.fileName,
      responseLanguage,
    });
    const transcript = transcription.transcript;
    const document = {
      fileName: audio.fileName,
      mimeType: "text/plain",
      text: transcript,
      inputType: "audio_transcript",
    };
    await recordSafely(recordEvent, "ai.chat.audio.transcription_completed", "SUCCESS", {
      fileName: audio.fileName,
      transcriptCharacters: transcript.length,
      provider: transcription.provider,
      model: transcription.model,
      durationMs: Date.now() - startedAt,
    });
    return { transcript, document };
  } catch (error) {
    await recordSafely(recordEvent, "ai.chat.audio.transcription_failed", "FAILURE", {
      fileName: audio.fileName,
      code: error?.code || "AI_AUDIO_TRANSCRIPTION_FAILED",
      durationMs: Date.now() - startedAt,
    });
    throw error;
  }
}
