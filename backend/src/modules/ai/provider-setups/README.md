# AI Provider Setups

This folder documents provider setup evidence for the `architecture-improvement` branch. Entries are static repository inventories, not live connectivity tests. No API keys or secret values are stored here.

## Provider setup inventory

| Setup No. | Setup ID | Provider / purpose | Evidence found | Configuration reference | Current finding |
|---|---|---|---|---|---|
| **Setup 1** | `google-gemini-chat-env` | Google Gemini chat | `backend/src/modules/ai/services/aiProviderOrchestrator.js`, `backend/testGemini.js` | `GEMINI_API_KEY`, `GEMINI_MODEL`; SDK `@google/genai` | Existing integration detected; live status not checked |
| **Setup 1 (same provider)** | `google-gemini-embeddings-env` | Google Gemini knowledge embeddings | `backend/src/modules/ai/services/knowledgeEmbeddingService.js`, `backend/.env.example` | `GEMINI_EMBEDDING_MODEL`, `GEMINI_EMBEDDING_DIMENSIONS`, `KNOWLEDGE_EMBEDDINGS_ENABLED` | Existing integration detected; disabled by default in example env |
| **Setup 2** | `groq-openai-compatible` | GroqCloud chat API | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `https://api.groq.com/openai/v1`; encrypted provider key; `/chat/completions` | Generic compatible transport found; Groq DB record and live connection not verified |
| **Setup 3** | `openrouter-openai-compatible` | OpenRouter free-model API | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `https://openrouter.ai/api/v1`; encrypted provider key; exact free model ID; `/chat/completions` | Generic compatible transport found; OpenRouter DB record and live connection not verified |
| **Setup 4** | `cloudflare-workers-ai-openai-compatible` | Cloudflare Workers AI | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | Account-specific `https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1`; encrypted API token; `@cf/*` model ID | Generic compatible transport found; Cloudflare account configuration and live connection not verified |
| Excluded from FREE-only queue | `openai-official-sdk` | Official OpenAI API | Source/dependency inspection | No dedicated official SDK integration recorded in this inventory | Not included as a FREE provider setup |

## Existing provider-management infrastructure

- Provider records: `ai_providers` table and `AIProvider` model.
- Model records: `AIModel` model and provider association.
- Admin management and connection-test routes: `backend/src/modules/admin/adminRoutes.js`.
- Generic provider request implementation: `backend/src/utils/configuredProviderRequest.js`.
- Generic provider test: `backend/src/utils/testAiProvider.js`.
- Default orchestration: `backend/src/modules/ai/services/aiProviderOrchestrator.js`.

## Setup documentation

- [Setup 1 - Google Gemini](./google-gemini/README.md)
- [Setup 2 - GroqCloud](./groq/README.md)
- [Setup 3 - OpenRouter](./openrouter/README.md)
- [Setup 4 - Cloudflare Workers AI](./cloudflare-workers-ai/README.md)

## Known limitations

1. A GitHub source scan cannot read the user's local `.env` file or local SQLite provider records.
2. No live provider API request is made by these setup scanners.
3. The existing generic provider test checks the `/models` endpoint; it is not a full chat-generation test. Cloudflare Chat Completions support is documented, but its compatibility with this generic `/models` check has not been established.
4. Current runtime selection reads the latest enabled database provider; independent multiple setups per provider are not yet represented as a dedicated setup entity.
5. Generic API compatibility does not guarantee support for every provider-specific feature or optional header.

## Safety rules

- Never store API keys, tokens, passwords, or secret values in this folder.
- Scanners may report secret presence only, never secret values.
- Discovery and diagnostics must not enable, disable, install, or deploy providers.
- Live API tests and activation require explicit Master Admin approval.
- Keep existing Gemini functionality intact.
- Never silently route a FREE-only request to a paid model or paid fallback.

## Status definitions

- **Code detected:** relevant source implementation or compatible transport found.
- **Configured:** credential/configuration presence established by an approved local check; not the same as connectivity.
- **Connection tested:** approved live API check succeeded.
- **Chat tested:** approved chat completion succeeded.
