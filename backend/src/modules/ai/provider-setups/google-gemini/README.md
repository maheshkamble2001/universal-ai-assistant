# Setup 1 - Google Gemini

This folder documents the Google Gemini integration that already exists in the backend. It does not replace, move, or activate the existing integration.

## Setup status

**Setup number:** 1  
**Setup ID:** `google-gemini`

- Repository integration: detected
- SDK: `@google/genai` (lockfile version observed: `2.31.0`)
- Chat integration: `backend/src/modules/ai/services/aiProviderOrchestrator.js`
- Existing manual test script: `backend/testGemini.js`
- Knowledge embeddings integration: `backend/src/modules/ai/services/knowledgeEmbeddingService.js`
- Live API connection: not verified

## Files in this folder

- `README.md`: setup notes and safety guidance.
- `scanGeminiSetup.js`: read-only scanner for local environment presence and source integration.
- `scanGeminiSetup.test.js`: automated tests for scanner reporting and secret redaction.

## Run the read-only scanner

From the project's backend directory:

```powershell
node src/modules/ai/provider-setups/google-gemini/scanGeminiSetup.js
```

The report shows whether the local `.env` file exists, whether `GEMINI_API_KEY` appears to be set, the configured model, SDK dependency range, and source-file detection. It never prints the API key and makes no network requests.

Run the scanner test:

```powershell
node --test src/modules/ai/provider-setups/google-gemini/scanGeminiSetup.test.js
```

## Environment configuration

Add values only to the local backend `.env` file. Never commit real keys.

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=YOUR_SUPPORTED_GEMINI_MODEL

# Optional knowledge-embedding configuration
KNOWLEDGE_EMBEDDINGS_ENABLED=false
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_EMBEDDING_DIMENSIONS=768
```

The variable names above are based on the repository's existing `backend/.env.example`. The embedding feature is disabled by default. Keep it disabled unless the Master Admin explicitly approves enabling it.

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
2. Put the key in the local backend `.env` file as `GEMINI_API_KEY`. Do not paste it into GitHub, this README, logs, or chat.
3. Set `GEMINI_MODEL` to a model supported by the configured Gemini API key and SDK.
4. Run the read-only scanner to check local configuration presence.
5. Run a live API test only when the Master Admin approves a live API request. A configured key alone is not proof of connectivity.
6. Record connection and chat test results separately.

## Safety and compatibility

- Scanner is read-only: it does not write files, change settings, or make network requests.
- Never store API keys, tokens, passwords, or secret values in this folder.
- Do not enable knowledge embeddings automatically.
- Do not install/update SDK packages as part of this setup record.
- Preserve the existing Gemini chat and embedding integrations.
- Any activation, configuration change, or live test requires explicit Master Admin approval.

## Current verification

| Check | Result |
|---|---|
| Gemini source integration found | Yes |
| SDK dependency found | Yes |
| Scanner committed | Yes |
| Scanner tests committed | Yes; execution pending |
| Local API key presence | Not checked from GitHub |
| Live connection | Not tested |
| Chat response | Not tested |
| Embedding response | Not tested |
