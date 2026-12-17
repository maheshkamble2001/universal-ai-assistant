// Provider model catalogue. Account availability must be confirmed by a live provider probe.
export const ANTHROPIC_MODEL_CATALOG = Object.freeze([
  {
    key: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    apiModelId: "claude-haiku-5-5",
    maxOutputTokens: 128000,
    contextWindow: 1000000,
    capability: "chat-completion",
    modality: ["text", "image"],
    tier: "fast",
    status: "CONNECTION_TEST_REQUIRED",
    note: "High-volume, latency-sensitive tasks; adaptive thinking is supported by the API.",
  },
  {
    key: "claude-sonnet-4",
    name: "Claude Sonnet 4",
    apiModelId: "claude-sonnet-4-20250514",
    capability: "chat-completion",
    modality: ["text", "image"],
    tier: "catalogued",
    status: "CONNECTION_TEST_REQUIRED",
  },
  {
    key: "claude-opus-4",
    name: "Claude Opus 4",
    apiModelId: "claude-opus-4-20250514",
    capability: "chat-completion",
    modality: ["text", "image"],
    tier: "catalogued",
    status: "CONNECTION_TEST_REQUIRED",
  },
]);
