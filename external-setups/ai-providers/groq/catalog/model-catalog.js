/**
 * GroqCloud model catalogue.
 * Model IDs are checked against Groq's documented model families; account access
 * is verified dynamically through GET /openai/v1/models.
 */
export const GROQ_MODEL_CATALOG = Object.freeze([
  { key: "gpt-oss-120b", name: "OpenAI GPT OSS 120B", apiModelId: "openai/gpt-oss-120b", capability: "chat-completion", modality: ["text"], tier: "production" },
  { key: "gpt-oss-20b", name: "OpenAI GPT OSS 20B", apiModelId: "openai/gpt-oss-20b", capability: "chat-completion", modality: ["text"], tier: "production" },
  { key: "gpt-oss-safeguard-20b", name: "OpenAI GPT OSS Safeguard 20B", apiModelId: "openai/gpt-oss-safeguard-20b", capability: "moderation", modality: ["text"], tier: "preview" },
  { key: "qwen-3-8-27b", name: "Qwen 3.8 27B", apiModelId: "qwen/qwen3.8-27b", capability: "chat-completion", modality: ["text", "image"], tier: "preview" },
  { key: "minimax-m2-7", name: "MiniMax M2.7", apiModelId: "minimaxai/minimax-m2.7", capability: "chat-completion", modality: ["text"], tier: "enterprise" },
  { key: "muse-spark-open", name: "Muse Spark Open", apiModelId: "meta-models/muse-spark-open", capability: "chat-completion", modality: ["text", "image"], tier: "enterprise" },
  { key: "whisper-large-v3", name: "Whisper Large V3", apiModelId: "whisper-large-v3", capability: "transcription-and-translation", modality: ["audio"], tier: "production" },
  { key: "whisper-large-v3-turbo", name: "Whisper Large V3 Turbo", apiModelId: "whisper-large-v3-turbo", capability: "transcription", modality: ["audio"], tier: "production" },
  { key: "orpheus-v1-english", name: "Orpheus V1 English", apiModelId: "canopylabs/orpheus-v1-english", capability: "text-to-speech", modality: ["text", "audio"], tier: "preview" },
  { key: "orpheus-arabic-saudi", name: "Orpheus Arabic Saudi", apiModelId: "canopylabs/orpheus-arabic-saudi", capability: "text-to-speech", modality: ["text", "audio"], tier: "preview" },
  { key: "llama-prompt-guard-2-22m", name: "Llama Prompt Guard 2 22M", apiModelId: "meta-llama/llama-prompt-guard-2-22m", capability: "moderation", modality: ["text"], tier: "preview" },
  { key: "llama-prompt-guard-2-86m", name: "Llama Prompt Guard 2 86M", apiModelId: "meta-llama/llama-prompt-guard-2-86m", capability: "moderation", modality: ["text"], tier: "preview" }
]);

export function getGroqModelByKey(key) {
  return GROQ_MODEL_CATALOG.find((model) => model.key === key) ?? null;
}

export function getGroqModelsByCapability(capability) {
  return GROQ_MODEL_CATALOG.filter((model) => model.capability === capability);
}
