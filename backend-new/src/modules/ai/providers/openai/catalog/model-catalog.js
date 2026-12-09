// Initial provider catalogue. Account availability must be confirmed by a live provider probe.
export const OPENAI_MODEL_CATALOG = Object.freeze([
  {
    "key": "gpt-4.1",
    "name": "GPT-4.1",
    "apiModelId": "gpt-4.1",
    "capability": "chat-completion",
    "modality": [
      "text",
      "image"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  },
  {
    "key": "gpt-4.1-mini",
    "name": "GPT-4.1 mini",
    "apiModelId": "gpt-4.1-mini",
    "capability": "chat-completion",
    "modality": [
      "text",
      "image"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  },
  {
    "key": "text-embedding-3-small",
    "name": "Text Embedding 3 Small",
    "apiModelId": "text-embedding-3-small",
    "capability": "embeddings",
    "modality": [
      "text"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  }
]);
