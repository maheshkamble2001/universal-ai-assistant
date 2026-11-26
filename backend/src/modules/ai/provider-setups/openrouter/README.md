# Setup 3 - OpenRouter

This folder documents OpenRouter's free-model API access through the existing OpenAI-compatible provider transport. It does not install an SDK, create credentials, enable a provider, or make network requests.

## Provider details

- Provider: OpenRouter
- API base URL: `https://openrouter.ai/api/v1`
- Chat endpoint: `/chat/completions`
- Models endpoint: `/models`
- Authentication: Bearer API key
- API format: OpenAI-compatible chat completions
- Free access: OpenRouter lists free model variants, commonly with model IDs ending in `:free`, and provides a free-model router ID `openrouter/free`.
- Free model access is rate-limited. Current official documentation states 20 requests/minute and 50 requests/day for `:free` variants for accounts below the purchased-credit threshold; accounts that have purchased at least $10 in credits can have a higher daily cap. Limits and eligibility may change.

Official references:
- Free models: https://openrouter.ai/collections/free-models
- Pricing: https://openrouter.ai/pricing
- API quickstart: https://openrouter.ai/docs/quickstart
- Rate limits: https://openrouter.ai/docs/api-reference/limits
- API keys: https://openrouter.ai/keys

## FREE-only model selection rules

1. Only use a model ID explicitly listed as free at the time of selection, typically ending in `:free`, or the documented `openrouter/free` router.
2. Do not assume a model is free because its base model name appears in a free collection; confirm the exact model ID and current pricing.
3. Do not use paid model IDs or paid fallbacks in this FREE-only setup.
4. Re-check the free model collection and rate limits periodically because availability, model IDs, and quotas can change.
5. Free access is suitable for development and limited personal use, not guaranteed unlimited production capacity.

## Existing project integration

The repository already contains a generic OpenAI-compatible request transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

OpenRouter's chat completions API is compatible with this transport format when the configured base URL and model ID are correct. This setup record does not prove that an OpenRouter provider row exists or that a live request succeeds.

## Configuration reference

When the Master Admin explicitly configures OpenRouter through the existing provider-management flow, use:

| Field | Value |
|---|---|
| Provider name | OpenRouter |
| Base URL | `https://openrouter.ai/api/v1` |
| API key | OpenRouter API key (store only through the existing encrypted provider-key flow) |
| Model | Exact currently-free model ID, including `:free` where applicable |
| Chat path | `/chat/completions` |
| Models path | `/models` |

Optional OpenRouter attribution headers such as `HTTP-Referer` and `X-OpenRouter-Title` are not assumed to be supported by the current generic transport. Do not claim they are sent unless the transport is explicitly updated and reviewed.

Never put a real API key in this folder, source control, logs, or chat.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/openrouter/scanOpenRouterSetup.js
```

The scanner checks repository source evidence and reports only whether optional local `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` values are present. It never prints secret values and never makes a network request. The current project stores provider credentials through its encrypted provider configuration, so absence of an environment key does not prove that OpenRouter is unconfigured in the application.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/openrouter/scanOpenRouterSetup.test.js
```

## Status meanings

- Code detected: generic OpenAI-compatible transport source was found.
- Environment key present: optional `OPENROUTER_API_KEY` exists locally; this is not a connection test.
- Database provider configuration: not inspected by this scanner.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no API calls, file writes, provider activation, or deployment.
- Never expose API key values.
- Keep provider disabled until Master Admin approval.
- Confirm the exact model ID is currently free before using it.
- Never silently fall back from a free model to a paid model.
- Free model quotas and availability may change.
