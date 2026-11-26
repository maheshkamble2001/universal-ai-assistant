# Setup 2 - GroqCloud

This folder documents the GroqCloud provider setup using the repository's existing OpenAI-compatible provider transport. It does not install an SDK, create credentials, enable a provider, or make network requests.

## Provider details

- Provider: GroqCloud
- API base URL: `https://api.groq.com/openai/v1`
- Chat endpoint: `/chat/completions`
- Models endpoint: `/models`
- Authentication: Bearer API key
- Compatibility: OpenAI-compatible API; compatibility is not identical across every OpenAI feature.
- Free access: Groq offers a Free tier with model-specific rate limits. Availability and limits depend on the account and model. Verify the selected model's current pricing and limits in the Groq Console before setting its pricing model to `FREE`. Do not assume every Groq-hosted model is free.

Official references:
- API compatibility: https://console.groq.com/docs/openai
- Supported models and model IDs: https://console.groq.com/docs/models
- Rate limits: https://console.groq.com/docs/rate-limits
- Billing: https://console.groq.com/docs/billing-faqs
- Console/API keys: https://console.groq.com/keys

## Existing project integration

The repository already contains a generic OpenAI-compatible request transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

This means Groq can be represented through the existing provider configuration if the generic transport supports the required request shape. This setup record does not claim that a Groq provider row exists or that a live request succeeds.

## Configuration reference

When the Master Admin explicitly configures Groq in the existing provider-management UI, use:

| Field | Value |
|---|---|
| Provider name | GroqCloud |
| Base URL | `https://api.groq.com/openai/v1` |
| API key | Groq API key (store only through the existing encrypted provider-key flow) |
| Model | Exact active model ID shown in Groq Console |
| Chat path | `/chat/completions` |
| Models path | `/models` |

Do not put a real API key in this folder, source control, logs, or chat. Do not add an unencrypted key to `.env.example`.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/groq/scanGroqSetup.js
```

The scanner checks repository source evidence and reports only whether optional local `GROQ_API_KEY` / `GROQ_MODEL` environment values are present. It never prints secret values and never makes a network request. Because the current project stores provider credentials in its encrypted database configuration, absence of `GROQ_API_KEY` in `.env` does not prove that Groq is unconfigured in the application.

Run its tests:

```powershell
node --test src/modules/ai/provider-setups/groq/scanGroqSetup.test.js
```

## Status meanings

- Code detected: generic OpenAI-compatible transport source was found.
- Environment key present: optional `GROQ_API_KEY` exists locally; this is not a connection test.
- Provider configured: not determined by this read-only source scanner because the provider record and encrypted key live in the database.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no API calls, file writes, provider activation, or deployment.
- Never expose API key values.
- Keep provider disabled until Master Admin approval.
- Confirm model-specific Free tier availability and rate limits before classifying a model as `FREE`.
- A rate limit or free quota is not an unlimited usage guarantee.
