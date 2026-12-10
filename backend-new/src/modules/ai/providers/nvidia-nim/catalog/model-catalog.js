// Initial provider catalogue. Account availability must be confirmed by a live provider probe.
export const NVIDIANIM_MODEL_CATALOG = Object.freeze([
  {
    "key": "meta-llama-3.1-8b-instruct",
    "name": "Llama 3.1 8B Instruct",
    "apiModelId": "meta/llama-3.1-8b-instruct",
    "capability": "chat-completion",
    "modality": [
      "text"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  },
  {
    "key": "meta-llama-3.1-70b-instruct",
    "name": "Llama 3.1 70B Instruct",
    "apiModelId": "meta/llama-3.1-70b-instruct",
    "capability": "chat-completion",
    "modality": [
      "text"
    ],
    "tier": "catalogued",
    "status": "CONNECTION_TEST_REQUIRED"
  }
]);
