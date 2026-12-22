if (process.env.RUN_GEMINI_LIVE_TESTS === "true") {
  import { mkdir, writeFile } from "node:fs/promises";
  import { dirname, resolve } from "node:path";
  import { createGemini38FlashTtsSetup } from "./setup.js";
  
  const setup = createGemini38FlashTtsSetup();
  const text = process.env.GEMINI_TTS_TEST_TEXT ||
    "Hello! This is a live text to speech test from Universal AI Assistant.";
  
  try {
    const result = await setup.generateSpeech({
      text,
      voiceName: process.env.GEMINI_3_8_FLASH_TTS_VOICE || undefined,
      style: process.env.GEMINI_TTS_TEST_STYLE || "clear, natural and friendly",
    });
  
    const isWave =
      result.audioBuffer.length >= 12 &&
      result.audioBuffer.toString("ascii", 0, 4) === "RIFF" &&
      result.audioBuffer.toString("ascii", 8, 12) === "WAVE";
  
    if (!isWave) {
      throw new Error(
        `Expected a complete WAV response, received ${result.mimeType} without a RIFF/WAVE header.`,
      );
    }
  
    const outputPath = resolve(
      process.cwd(),
      process.env.GEMINI_TTS_OUTPUT_PATH || "tmp/gemini-3-8-flash-tts-output.wav",
    );
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, result.audioBuffer);
  
    process.stdout.write(JSON.stringify({
      success: true,
      provider: result.provider,
      model: result.model,
      voiceName: result.voiceName,
      mimeType: result.mimeType,
      audioBytes: result.audioBuffer.length,
      outputPath,
    }, null, 2) + "\n");
  } catch (error) {
    process.stderr.write(JSON.stringify({
      success: false,
      code: error.code || "GEMINI_TTS_LIVE_TEST_FAILED",
      statusCode: error.statusCode || null,
      message: error.message,
    }, null, 2) + "\n");
    process.exitCode = 1;
  }
  
}
