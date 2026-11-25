# Google Gemini Setup

This folder documents the Google Gemini integration that already exists in the backend. It does not replace, move, or activate the existing integration.

## Setup status

- Repository integration: detected
- SDK: `@google/genai` (lockfile version observed: `2.31.0`)
- Chat integration: `backend/src/modules/ai/services/aiProviderOrchestrator.js`
- Existing manual test script: `backend/testGemini.js`
- Knowledge embeddings integration: `backend/src/modules/ai/services/knowledgeEmbeddingService.js`
- Live API connection: not verified by this repository scan

## Environment configuration

Add values only to the local backend environment file. Never commit real keys.

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=YOUR_SUPPORTED_GEMINI_MODEL

# Optional knowledge-embedding configuration
KNOWLEDGE_EMBEDDINGS_ENABLED=false
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_EMBEDDING_DIMENSIONS=768
```

The variable names above are based on the repository's existing `backend/.env.example`. The embedding feature is shown disabled by default. Keep it disabled unless the Master Admin explicitly approves enabling it.

## Existing integration points

| Capability | Existing source |
|---|---|
| Gemini chat orchestration | `backend/src/modules/ai/services/aiProviderOrchestrator.js` |
| Manual Gemini test | `backend/testGemini.js` |
| Gemini knowledge embeddings | `backend/src/modules/ai/services/knowledgeEmbeddingService.js` |
| Environment variable examples | `backend/.env.example` |
| SDK dependency | `backend/package.json` and `backend/package-lock.json` |

## Setup procedure

1. Obtain a Gemini API key from the Google AI developer console using the account controlled by the Master Admin.
2. Put the key in the local backend environment file as `GEMINI_API_KEY`. Do not paste it into GitHub, this README, logs, chat, or screenshots.
3. Set `GEMINI_MODEL` to a model supported by the configured Gemini API key and SDK.
4. Restart the backend so the process reads the updated environment.
5. Run the existing Gemini test only when the Master Admin approves a live API request. Do not assume the test has passed merely because the key is present.
6. Record the result as one of: configured, connection-tested, or chat-tested. A configured key alone is not proof of connectivity.

## Safety and compatibility

- This is a documentation/setup record for the existing integration; no active provider code was changed.
- Do not expose or store API key values in this folder.
- Do not enable knowledge embeddings automatically.
- Do not install/update SDK packages as part of this setup record.
- Preserve the existing Gemini chat and embedding integrations while other provider setups are added.
- Any activation, configuration change, or live test requires explicit Master Admin approval.

## Current verification

| Check | Result |
|---|---|
| Gemini source integration found | Yes |
| SDK dependency found | Yes |
| Environment variable names found | Yes |
| Local API key presence | Not checked |
| Live connection | Not tested |
| Chat response | Not tested |
| Embedding response | Not tested |
