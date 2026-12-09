// Initial provider catalogue. Account availability must be confirmed by a live provider probe.
export const ANTHROPIC_MODEL_CATALOG = Object.freeze([
  {
    "key": "claude-sonnet-4",
    "name": "Claude Sonnet 4",
    "apiModelId": "claude-sonnet-4-20250514",
    "capability": "chat-completion",
    "modality": [
      "text",
      "image"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  },
  {
    "key": "claude-opus-4",
    "name": "Claude Opus 4",
    "apiModelId": "claude-opus-4-20250514",
    "capability": "chat-completion",
    "modality": [
      "text",
      "image"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  }
]);
