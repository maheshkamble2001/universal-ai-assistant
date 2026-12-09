// Initial provider catalogue. Account availability must be confirmed by a live provider probe.
export const DEEPSEEK_MODEL_CATALOG = Object.freeze([
  {
    "key": "deepseek-chat",
    "name": "DeepSeek Chat",
    "apiModelId": "deepseek-chat",
    "capability": "chat-completion",
    "modality": [
      "text"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  },
  {
    "key": "deepseek-reasoner",
    "name": "DeepSeek Reasoner",
    "apiModelId": "deepseek-reasoner",
    "capability": "reasoning",
    "modality": [
      "text"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  }
]);
