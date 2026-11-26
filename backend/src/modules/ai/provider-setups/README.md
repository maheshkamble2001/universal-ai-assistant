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
| **Setup 5** | `nvidia-nim-openai-compatible` | NVIDIA NIM hosted API | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `https://integrate.api.nvidia.com/v1`; encrypted NVIDIA API key; exact Free Endpoint model ID; `/chat/completions` | Generic compatible chat transport found; NVIDIA account/model eligibility and live chat not verified |
| **Setup 6** | `zai-glm-openai-compatible` | Z.ai (GLM) API | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `https://api.z.ai/api/paas/v4`; encrypted API key; `/chat/completions`; known free model IDs `glm-4.7-flash`, `glm-4.5-flash`, `glm-4.6v-flash` | Generic compatible chat transport found; Z.ai account, free quota and live chat not verified |
| **Setup 7** | `cohere-trial-openai-compatible` | Cohere Compatibility API | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `https://api.cohere.ai/compatibility/v1`; encrypted Trial API key; `/chat/completions` | Generic compatible chat transport found; trial key, account limits and live chat not verified; trial is not production/commercial eligible |
| **Setup 8** | `ollama-local-openai-compatible` | Ollama local inference | `backend/src/utils/providerUrlSecurity.js`, `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `http://127.0.0.1:11434/v1`; provider type `local`; no API key; model installed locally | Local URL validation and compatible transport detected; Ollama runtime and installed models not checked |
| **Setup 10** | `lm-studio-local-openai-compatible` | LM Studio local inference | `backend/src/utils/providerUrlSecurity.js`, `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `http://127.0.0.1:1234/v1`; provider type `local`; no API key by default; local model ID | Compatible local chat and models endpoints documented; app/server/model not checked; generic local transport cannot send optional LM Studio auth token |
| **Setup 11** | `localai-local-openai-compatible` | LocalAI self-hosted inference | `backend/src/utils/providerUrlSecurity.js`, `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | `http://127.0.0.1:8080/v1`; provider type `local`; no token sent by current generic local transport | OpenAI-compatible API documented; LocalAI install/server/model not checked; server must be loopback-only |
| Excluded from FREE-only queue | `openai-official-sdk` | Official OpenAI API | Source/dependency inspection | No dedicated official SDK integration recorded in this inventory | Not included as a FREE provider setup |

## Free-only selection policy

- Keep only providers/models that can be used without purchasing credits, starting a paid subscription, or enabling pay-as-you-go.
- Groq: use only models currently listed under its free plan.
- OpenRouter: use only model IDs ending in `:free`; never fall back to a paid model.
- Cloudflare Workers AI: use only models eligible under the Workers Free allowance; exclude models requiring a paid plan or prepaid credits.
- NVIDIA NIM: developer/prototype access only; verify the account's free access and do not treat it as production entitlement.
- Z.ai: use only models explicitly marked free (such as eligible Flash models); verify current account quota.
- Cohere: trial/evaluation only; not for production or commercial workloads unless the provider grants an eligible free production key.
- Gemini: use only models with a current Free Tier in Google AI Studio; paid-only models and paid grounding/tool charges are excluded.
- Ollama, LM Studio, and LocalAI: free local software; hardware, electricity, model licenses, and storage still apply.
- Hugging Face Inference Providers removed from active setup: Free accounts currently have no included inference credits; hosted inference requires purchased credits or a paid subscription.
- Do not add a provider whose free status cannot be confirmed. Defer it until its no-payment offer is verified.

## Aggregate Project Setups scanner

- Scanner registry: `providerSetupScannerRegistry.js`
- Scanner tests: `providerSetupScannerRegistry.test.js`
- Master Admin endpoint: `POST /api/admin/provider-setups/scan-all`
- The Project Setups menu uses this endpoint to list all active provider setup checks, including both Gemini chat and embeddings as separate setup entries.
- The aggregate scanner invokes each read-only scanner independently and reports per-setup failures without hiding successful scans.
- It reports source-code detection and configuration-presence indicators only. It does not call provider APIs, inspect the encrypted provider database, run a live connection test, install software, download models, or enable providers.
- Hugging Face is excluded from the active scanner registry because hosted inference requires purchased credits for a Free account.
- Run tests from the backend directory: `node --test src/modules/ai/provider-setups/providerSetupScannerRegistry.test.js`.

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
- [Setup 5 - NVIDIA NIM](./nvidia-nim/README.md)
- [Setup 6 - Z.ai (GLM)](./zai/README.md)
- [Setup 7 - Cohere](./cohere/README.md)
- [Setup 8 - Ollama (Local AI)](./ollama/README.md)
- [Setup 10 - LM Studio (Local AI)](./lm-studio/README.md)
- [Setup 11 - LocalAI (Self-hosted AI Runtime)](./localai/README.md)

## Deferred / paid-required providers

- Hugging Face Inference Providers: excluded from active FREE-only setups because Free accounts currently have no included inference credits; hosted inference requires purchased credits. Reconsider only if a no-payment free allowance becomes available again.

## Known limitations

1. A GitHub source scan cannot read the user's local `.env` file or local SQLite provider records.
2. No live provider API request is made by these setup scanners.
3. The existing generic provider test checks the `/models` endpoint; it is not a full chat-generation test. Cloudflare, NVIDIA, Z.ai, and Cohere compatibility chat paths are documented, but compatibility with the generic `/models` check has not been established. Ollama, LM Studio and LocalAI document local OpenAI-compatible chat and models endpoints; local runtime availability is not established by static source inspection.
4. Current runtime selection reads the latest enabled database provider; independent multiple setups per provider are not yet represented as a dedicated setup entity.
5. Generic API compatibility does not guarantee support for every provider-specific feature or optional header. Cohere reasoning effort, vision, tools, citations, and structured outputs are not wired through the current generic transport.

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
