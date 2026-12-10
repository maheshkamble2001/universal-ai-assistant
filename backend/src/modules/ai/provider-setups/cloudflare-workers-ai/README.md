# Setup 4 - Cloudflare Workers AI

This folder documents Cloudflare Workers AI using its OpenAI-compatible Chat Completions endpoint and the repository's existing provider transport. It does not create credentials, install packages, enable a provider, or make network requests.

## Provider details

- Provider: Cloudflare Workers AI
- API base URL: `https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1`
- Chat endpoint: `/chat/completions`
- Authentication: Cloudflare API token as Bearer token
- Required permission: Account > Workers AI > Read
- Model IDs use the `@cf/author/model` format.
- API format: OpenAI-compatible Chat Completions for supported text-generation models.

Official references:
- OpenAI-compatible endpoints: https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
- REST API: https://developers.cloudflare.com/workers-ai/
- Pricing and free allocation: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Model catalog: https://developers.cloudflare.com/workers-ai/models/
- Create API token: https://developers.cloudflare.com/fundamentals/api/get-started/create-token/

## Free plan details (checked 26 November 2026)

Cloudflare's current pricing documentation lists **10,000 Neurons per day at no charge** on the Workers Free plan. The allocation resets at 00:00 UTC. Neurons are compute units, not tokens, so the number of requests depends on the selected model and request size.

- On the Workers Free plan, requests stop when the daily free allocation is exhausted; this is not unlimited free usage.
- Some models require a paid billing method and are not eligible for the free allocation. Check the official pricing page for the current exclusion list before selecting a model.
- Do not enable paid billing or use a paid model for this FREE-only setup.
- Do not silently fall back to a paid model.
- Model availability, per-model neuron rates, and eligibility can change.

Examples currently identified by Cloudflare's published changelog as available on the Free plan include:
- `@cf/zai-org/glm-4.7-flash`
- `@cf/google/gemma-4-26b-a4b-it`
- `@cf/nvidia/nemotron-3-120b`

These are examples, not a permanent guarantee. Re-check the official catalog and pricing page before adding any model to the registry.

## Existing project integration

The repository has a generic OpenAI-compatible request transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

The configured chat request appends `/chat/completions` to the base URL, matching Cloudflare's OpenAI-compatible endpoint path. Configure the base URL with the actual Cloudflare Account ID; do not leave the literal `{ACCOUNT_ID}` placeholder in an active provider record.

Important compatibility note: the existing generic connection test requests `/models`. Cloudflare's published compatibility documentation confirms Chat Completions, but this setup does not assume the `/models` endpoint works identically. A successful generic `/models` check is not yet established. Live chat verification requires separate Master Admin approval.

## Configuration reference

When the Master Admin explicitly configures Cloudflare Workers AI through the existing provider-management flow:

| Field | Value |
|---|---|
| Provider name | Cloudflare Workers AI |
| Provider type | external |
| Base URL | `https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1` |
| API key | Cloudflare API token with Workers AI Read permission; store only via encrypted provider-key flow |
| Model | Exact eligible model ID, e.g. `@cf/zai-org/glm-4.7-flash` |
| Chat path | `/chat/completions` |

The current generic provider transport sends `Authorization: Bearer <token>`, which matches Cloudflare's documented authentication. Do not store the real token in this folder, source control, logs, or chat.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/cloudflare-workers-ai/scanCloudflareWorkersAiSetup.js
```

The scanner checks repository source evidence and reports only whether optional local `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `CLOUDFLARE_AI_MODEL` environment values are present. It never prints secret values and never makes a network request. The current application may store provider credentials in its encrypted database configuration, so environment absence does not prove the provider is unconfigured.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/cloudflare-workers-ai/scanCloudflareWorkersAiSetup.test.js
```

## Status meanings

- Code detected: generic OpenAI-compatible transport source was found.
- Environment values present: optional local environment values exist; this is not a connection test.
- Database provider configuration: not inspected by this scanner.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no API calls, file writes, provider activation, or deployment.
- Never expose API tokens or account secrets.
- Keep provider disabled until Master Admin approval.
- Use only models verified as eligible on the Free plan.
- Do not enable paid billing, use prepaid credits, or configure paid fallbacks for this FREE-only setup.
