# AI Provider Setups

This folder is the dedicated home for documenting and, in later approved steps, organizing provider setup integrations.

## Initial repository scan

Scan target: `architecture-improvement` branch  
Scan type: static GitHub source/configuration inspection  
Important: this is a code-detection inventory, not a live connectivity test. No API keys or secret values are recorded here.

| Setup No. | Setup ID | Provider / purpose | Evidence found | Detected configuration | Current finding |
|---|---|---|---|---|
| **Setup 1** | `google-gemini-chat-env` | Google Gemini chat | `backend/src/modules/ai/services/aiProviderOrchestrator.js`, `backend/testGemini.js` | `GEMINI_API_KEY`, `GEMINI_MODEL`; SDK `@google/genai` locked at `2.31.0` | Integration found; live status not checked |
| **Setup 1 (same provider)** | `google-gemini-embeddings-env` | Google Gemini knowledge embeddings | `backend/src/modules/ai/services/knowledgeEmbeddingService.js`, `backend/.env.example` | `GEMINI_API_KEY`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_EMBEDDING_DIMENSIONS`, `KNOWLEDGE_EMBEDDINGS_ENABLED`; default model `gemini-embedding-001`, dimensions `768` | Integration found; disabled by default in the example env; live status not checked |
| **Setup 2** | `groq-openai-compatible` | GroqCloud chat API | `backend/src/utils/configuredProviderRequest.js`, `backend/src/utils/testAiProvider.js` | Base URL `https://api.groq.com/openai/v1`; encrypted provider key; model ID; `/chat/completions` and `/models` endpoints | Generic compatible transport found; no Groq database record or live connection verified |\n| Excluded from FREE-only queue | `openai-official-sdk` | Official OpenAI API | Backend dependency manifest and source scan | No dedicated official OpenAI SDK integration found | OpenAI API is usage-billed; not added as a FREE provider setup |
| Pending | `openai-official-sdk` | Official OpenAI SDK integration | Backend dependency manifest and source scan | No `openai` SDK dependency or dedicated OpenAI environment variable found in inspected files | Not detected in inspected repository files |

## Existing provider-management infrastructure

- Provider records: `ai_providers` table and `AIProvider` model.
- Model records: `AIModel` model and provider association.
- Admin management and connection-test routes: `backend/src/modules/admin/adminRoutes.js`.
- Generic provider request implementation: `backend/src/utils/configuredProviderRequest.js`.
- Generic provider test: `backend/src/utils/testAiProvider.js`.
- Default orchestration: `backend/src/modules/ai/services/aiProviderOrchestrator.js`.

## Setup 2 - GroqCloud\n\nSee [Groq setup details](./groq/README.md). Groq uses the existing generic OpenAI-compatible transport; no new SDK or active integration was added. Groq's Free tier is subject to account/model-specific rate limits. Verify each model's current price before classifying it as FREE.\n\n## Known limitations from this scan

1. The repository scan cannot read the user's local `.env` file or local SQLite provider records.
2. No live provider API request was made during this scan.
3. The current generic provider test checks the `/models` endpoint; it is not a full chat-generation test.
4. Current runtime selection reads the latest enabled database provider; independent multiple setups per provider are not yet represented as a dedicated setup entity.
5. The existing Gemini integration has not been moved or modified. Keep it working while future setup management is designed.

## Safety rules

- Never store API keys, tokens, passwords, or secret values in this folder.
- Future scans must report only whether a secret is present, never its value.
- Discovery and diagnostics must not enable, disable, install, or deploy providers.
- Any code/configuration changes to active provider integrations require explicit Master Admin approval.
- Do not replace or remove existing Gemini functionality as part of setup discovery.

## Next implementation steps

1. Add a read-only scanner for source files and safe environment-variable presence checks.
2. Add a read-only database inventory for provider/model records (without selecting or exposing encrypted credentials).
3. Report each distinct setup with evidence, SDK/API/model versions, and separate statuses: detected, configured, connection-tested, chat-tested.
4. Keep live tests opt-in and explicitly approved by the Master Admin.
