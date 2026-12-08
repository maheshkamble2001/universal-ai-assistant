/**
 * GroqCloud model catalogue scoped to the user's ₹200 usage budget.
 * Account access is verified dynamically through GET /openai/v1/models.
 * Keep only models selected for the budget plan; availability is account-specific.
 */
export const GROQ_MODEL_CATALOG = Object.freeze([
  { key: "gpt-oss-120b", name: "OpenAI GPT OSS 120B", apiModelId: "openai/gpt-oss-120b", capability: "chat-completion", modality: ["text"], tier: "production", budgetRole: "limited-reasoning" },
  { key: "gpt-oss-20b", name: "OpenAI GPT OSS 20B", apiModelId: "openai/gpt-oss-20b", capability: "chat-completion", modality: ["text"], tier: "production", budgetRole: "general-chat" },
  { key: "gpt-oss-safeguard-20b", name: "OpenAI GPT OSS Safeguard 20B", apiModelId: "openai/gpt-oss-safeguard-20b", capability: "moderation", modality: ["text"], tier: "preview", budgetRole: "safety-moderation" },
  { key: "whisper-large-v3", name: "Whisper Large V3", apiModelId: "whisper-large-v3", capability: "transcription-and-translation", modality: ["audio"], tier: "production", budgetRole: "audio-translation" },
  { key: "whisper-large-v3-turbo", name: "Whisper Large V3 Turbo", apiModelId: "whisper-large-v3-turbo", capability: "transcription", modality: ["audio"], tier: "production", budgetRole: "low-cost-transcription" },
  { key: "llama-prompt-guard-2-22m", name: "Llama Prompt Guard 2 22M", apiModelId: "meta-llama/llama-prompt-guard-2-22m", capability: "moderation", modality: ["text"], tier: "preview", budgetRole: "low-cost-prompt-security" },
  { key: "llama-prompt-guard-2-86m", name: "Llama Prompt Guard 2 86M", apiModelId: "meta-llama/llama-prompt-guard-2-86m", capability: "moderation", modality: ["text"], tier: "preview", budgetRole: "prompt-security" }
]);

export function getGroqModelByKey(key) {
  return GROQ_MODEL_CATALOG.find((model) => model.key === key) ?? null;
}

export function getGroqModelsByCapability(capability) {
  return GROQ_MODEL_CATALOG.filter((model) => model.capability === capability);
}
