# ai / infrastructure

Provider-neutral AI orchestration, profile resolution and task routing.

Implement this layer according to `backend-new/ARCHITECTURE.md`. Do not import private files from sibling modules. Inventory existing behavior and contracts before migration.

## Prompt AI API setup

- Prompt AI currently uses the Google Gemini Developer API through the existing `@google/genai` SDK dependency.
- Prompt AI is a separate logical role from Main AI. It can use its own model setting while sharing the Gemini provider.
- The setup registry exposes only the Gemini Prompt AI API setup for the current phase.
- The read-only scanner checks whether the SDK is installed and whether a supported Gemini API key environment variable is configured. It never returns key values.
- The scanner does not make network requests or test API connectivity. Connection testing, prompt execution, model selection persistence, and token analytics are separate follow-up work.
- Other Prompt AI API providers can be added later through the provider-neutral registry/adapter design.
