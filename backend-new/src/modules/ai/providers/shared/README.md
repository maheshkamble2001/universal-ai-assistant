# Shared AI Provider Utilities

This package contains provider-neutral helpers shared by the external AI integrations.

## Current providers using the utilities

- Google Gemini / Google AI Studio
- GroqCloud

OpenAI's SDK is installed in the backend, but there is no completed OpenAI external provider setup in this branch yet. It is intentionally not represented as a configured provider.

## Common helpers

Import from `./index.js`:

- `resolveFirstConfiguredEnv(names, env)` — resolves the first non-empty environment value and returns only the value plus its source name.
- `normalizeProviderError(error, options)` — normalizes HTTP/network failures and identifies retryable conditions.
- `withProviderTimeout(operation, options)` — applies a timeout and passes an abort signal to the operation.
- `extractProviderText(response)` — extracts text from common Gemini and OpenAI-compatible response shapes.
- `createProviderModelRegistry(options)` — provides a consistent registry API: `list()`, `get()`, `has()`, `findByCapability()`, and `create()`.

## Provider utility entry points

Gemini:

```js
import {
  createGoogleGeminiModelRegistry,
  normalizeGoogleGeminiError,
  extractGoogleGeminiText,
  resolveGoogleGeminiCredentials,
} from "./google-gemini/index.js";
```

Groq:

```js
import {
  createGroqModelRegistry,
  normalizeGroqProviderError,
  extractGroqText,
  resolveGroqCredentials,
} from "./groq/index.js";
```

Both registries expose the same model-registry operations. Gemini setup still requires the consuming runtime to inject its Google GenAI SDK constructor. Groq setup can reuse an injected client or create one from the server-side `GROQ_API_KEY`.

Credential helpers return configuration state and the credential source name, never the secret itself. Do not serialize SDK clients or credentials into API responses, logs, or frontend state.

## Important runtime rules

- A catalogue entry is not proof that a model is enabled or healthy for an account.
- Use each setup's capability methods; do not call a model for a capability it does not support.
- Only mark a model ready after a successful connection test.
- Retry only failures marked `retryable`, with bounded attempts and backoff at the orchestration layer.
- These utilities do not choose a model. Main AI remains the decision-maker for task-based provider/model selection.
- Provider integrations do not receive database credentials or execute database mutations.

## Tests

From `backend-new/`:

```bash
npm run test:ai-provider-utilities
```
