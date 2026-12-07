# ai / infrastructure

Provider-neutral AI orchestration, profile resolution and task routing.

Implement this layer according to `backend-new/ARCHITECTURE.md`. Do not import private files from sibling modules. Inventory existing behavior and contracts before migration.

## Prompt AI API setup

- Prompt AI currently uses the Google Gemini Developer API through the existing `@google/genai` SDK dependency.
- Prompt AI is a separate logical role from Main AI. It can use its own model setting while sharing the Gemini provider.
- The read-only scanner checks whether the SDK is installed and whether a supported Gemini API key environment variable is configured. It never returns key values.
- The scanner does not make network requests or test API connectivity. Connection testing, prompt execution, model selection persistence, and token analytics are separate follow-up work.

## Gemini Free Tier model catalogue

- `geminiFreeTierModelCatalog.js` contains Gemini API models whose standard Free Tier pricing is documented by Google, including text generation, audio/Live/TTS, embeddings, and specialized Robotics models.
- The catalogue intentionally excludes paid-only image/video generation models and shut-down/deprecated model IDs.
- `GET /api/admin/prompt-ai/models` returns the catalogue to authenticated Master Admins.
- Free Tier pricing does not guarantee that every model is enabled for every API key, project, or region. Model access and rate limits must be verified with the configured key before activation.
- Preview models can change or be retired; lifecycle metadata is included to make this visible.
- The catalogue is metadata only. It does not automatically activate models, alter the Main AI default, call model endpoints, or create billing changes.
- Official references: https://ai.google.dev/gemini-api/docs/models and https://ai.google.dev/gemini-api/docs/pricing
- Other Prompt AI providers can be added later through the provider-neutral registry/adapter design.
