/**
 * Google AI Studio / Gemini Developer API model catalogue.
 *
 * Display names are product labels; apiModelId is the API identifier.
 * "ID_VERIFIED_ENDPOINT_TEST_REQUIRED" means documented identifier only:
 * credentials and account access still require a live test.
 */
export const GOOGLE_AI_MODEL_CATALOG = Object.freeze([
  { key: "gemini-robotics-er-2-preview", name: "Gemini Robotics ER 2 Preview", family: "gemini", modality: ["text", "image", "video"], capability: "robotics", apiModelId: "gemini-robotics-er-2-preview", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemini-3-6-flash", name: "Gemini 3.6 Flash", family: "gemini", modality: ["text", "image", "video"], capability: "generation", apiModelId: "gemini-3.6-flash", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemini-3-1-flash-lite", name: "Gemini 3.1 Flash Lite", family: "gemini", modality: ["text", "image", "video"], capability: "generation", apiModelId: "gemini-3.1-flash-lite", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemini-3-1-flash-tts", name: "Gemini 3.1 Flash TTS", family: "gemini", modality: ["text", "audio"], capability: "text-to-speech", apiModelId: "gemini-3.1-flash-tts-preview", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemma-4-26b", name: "Gemma 4 26B", family: "gemma", modality: ["text"], capability: "generation", apiModelId: "gemma-4-26b-a4b-it", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemma-4-31b", name: "Gemma 4 31B", family: "gemma", modality: ["text"], capability: "generation", apiModelId: "gemma-4-31b-it", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemini-3-flash", name: "Gemini 3 Flash", family: "gemini", modality: ["text", "image", "video"], capability: "generation", apiModelId: "gemini-3-flash-preview", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemini-2-5-flash-lite", name: "Gemini 2.5 Flash Lite", family: "gemini", modality: ["text", "image", "video"], capability: "generation", apiModelId: "gemini-2.5-flash-lite", status: "RESTRICTED_FOR_NEW_PROJECTS", apiSurface: "models.generateContent", replacementModelKey: "gemini-3-1-flash-lite", note: "Google API returns 404 for projects without legacy access; keep this entry for compatibility but block automatic calls." },
  { key: "gemini-2-5-flash-tts", name: "Gemini 2.5 Flash TTS", family: "gemini", modality: ["text", "audio"], capability: "text-to-speech", apiModelId: "gemini-2.5-flash-preview-tts", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.generateContent" },
  { key: "gemini-embedding-2", name: "Gemini Embedding 2", family: "gemini", modality: ["text", "image", "audio", "video", "pdf", "embedding"], capability: "embeddings", apiModelId: "gemini-embedding-2", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "models.embedContent" },
  { key: "lyria-realtime", name: "Lyria Realtime", family: "lyria", modality: ["audio"], capability: "music-generation", apiModelId: "lyria-realtime-exp", status: "ID_VERIFIED_ENDPOINT_ADAPTER_REQUIRED", apiSurface: "live.musicGeneration", note: "Realtime music endpoint is documented; a dedicated music-generation adapter is still required." },
  { key: "gemini-4-live", name: "Gemini 4 Live", family: "gemini", modality: ["audio", "video", "realtime"], capability: "live", apiModelId: "gemini-4-live", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" },
  { key: "gemini-4-live-translate", name: "Gemini 4 Live Translate", family: "gemini", modality: ["audio", "realtime"], capability: "live-translation", apiModelId: "gemini-4-live-translate", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" },
  { key: "gemini-3-8-live", name: "Gemini 3.8 Live", family: "gemini", modality: ["audio", "video", "realtime"], capability: "live", apiModelId: "gemini-3.8-live", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" },
  { key: "gemini-3-8-live-extended-thinking", name: "Gemini 3.8 Live Extended Thinking", family: "gemini", modality: ["audio", "video", "realtime"], capability: "live-reasoning", apiModelId: "gemini-3.8-live-extended-thinking", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" },
  { key: "gemini-3-5-transcribe-live", name: "Gemini 3.5 Transcribe Live", family: "gemini", modality: ["audio", "realtime"], capability: "transcription", apiModelId: "gemini-3.5-transcribe-live", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" },
  { key: "gemini-3-5-live-translate", name: "Gemini 3.5 Live Translate", family: "gemini", modality: ["audio", "realtime"], capability: "live-translation", apiModelId: "gemini-3.5-live-translate-preview", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" },
  { key: "gemini-3-flash-live", name: "Gemini 3 Flash Live", family: "gemini", modality: ["audio", "video", "realtime"], capability: "live", apiModelId: "gemini-3.1-flash-live-preview", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect", aliasNote: "Google's documented model name is Gemini 3.1 Flash Live Preview." },
  { key: "gemini-2-5-flash-native-audio-dialog", name: "Gemini 2.5 Flash Native Audio Dialog", family: "gemini", modality: ["audio", "realtime"], capability: "native-audio-dialog", apiModelId: "gemini-2.5-flash-native-audio-preview-12-2025", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED", apiSurface: "live.connect" }
]);

export function getGoogleAIModelByKey(key) {
  return GOOGLE_AI_MODEL_CATALOG.find((model) => model.key === key) ?? null;
}

export function getGoogleAIModelsByCapability(capability) {
  return GOOGLE_AI_MODEL_CATALOG.filter((model) => model.capability === capability);
}

export function getCallableGoogleAIModels() {
  return GOOGLE_AI_MODEL_CATALOG.filter((model) =>
    model.apiModelId && ["ID_VERIFIED_ENDPOINT_TEST_REQUIRED", "ID_VERIFIED_ENDPOINT_ADAPTER_REQUIRED"].includes(model.status)
  );
}
