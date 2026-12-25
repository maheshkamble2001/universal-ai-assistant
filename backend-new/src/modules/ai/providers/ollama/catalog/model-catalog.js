// Local models do not consume hosted API quotas. Pull a model before running its connection test.
export const OLLAMA_MODEL_CATALOG = Object.freeze([
  {
    key: "qwen3-8b",
    name: "Qwen 3 8B (Local)",
    apiModelId: "qwen3:8b",
    capability: "chat-completion",
    modality: ["text"],
    tier: "local",
    status: "LOCAL_MODEL_PULL_REQUIRED",
    note: "Install locally with: ollama pull qwen3:8b",
  },
  {
    key: "gemma3-4b",
    name: "Gemma 3 4B (Local Vision)",
    apiModelId: "gemma3:4b",
    capability: "chat-completion",
    modality: ["text", "image"],
    tier: "local",
    status: "LOCAL_MODEL_PULL_REQUIRED",
    note: "Supports text and image input. Install locally with: ollama pull gemma3:4b",
  },
]);
