# Setup 6 - Z.ai (GLM)

This folder documents Z.ai's general OpenAI-compatible API using the repository's existing provider request transport. It does not create credentials, install packages, enable a provider, or make network requests.

## Provider details

- Provider: Z.ai (GLM)
- General API base URL: `https://api.z.ai/api/paas/v4`
- Chat endpoint: `/chat/completions`
- Authentication: Bearer API key
- Protocol: OpenAI-compatible Chat Completions
- Coding Plan endpoints are separate and are not used by this setup.

Official references:
- API pricing: https://docs.z.ai/guides/overview/pricing
- OpenAI-compatible integration: https://docs.z.ai/guides/develop/openai/python
- Model documentation: https://docs.z.ai/guides/llm
- Rate limits (account console): https://z.ai/manage-apikey/rate-limits
- API key management: https://z.ai/manage-apikey/apikey-list

## Free models (checked 26 November 2026)

The public Z.ai pricing information lists these model IDs as free for input and output tokens:

| Model ID | Use | Pricing status |
|---|---|---|
| `glm-4.7-flash` | General text, coding and reasoning-oriented tasks | Free |
| `glm-4.5-flash` | General text tasks | Free |
| `glm-4.6v-flash` | Vision-capable model for image understanding | Free |

Important:
- Do not assume other GLM models are free. GLM-5.x, FlashX and other variants may be paid.
- Public documentation does not provide fixed free-tier RPM/TPM quotas; check the account's rate-limit console.
- Whether a payment card is required to create/use a free model is not clearly stated in the public docs.
- Free pricing may change. Re-check the official pricing page before selecting a model.
- Free model pricing does not mean unlimited throughput or guaranteed availability.

## Existing project integration

The repository contains a generic OpenAI-compatible request transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

The chat transport sends Bearer authentication and appends `/chat/completions`, which matches the documented Z.ai general API endpoint.

Important compatibility note:
- The existing generic provider connection test calls `/models`.
- This setup documents Chat Completions; it does not assume the `/models` check is supported or verified.
- A successful `/models` check is not a chat-generation test.
- The current generic request body does not include Z.ai-specific optional fields such as `thinking`. Do not claim explicit thinking mode is enabled until a separately reviewed change adds and tests it.

## Configuration reference

When the Master Admin explicitly configures Z.ai through the existing provider-management flow:

| Field | Value |
|---|---|
| Provider name | Z.ai (GLM) |
| Provider type | external |
| Base URL | `https://api.z.ai/api/paas/v4` |
| API key | Z.ai API key; store only through existing encrypted provider-key flow |
| Default model | `glm-4.7-flash` after confirming it is still free |
| Other free model IDs | `glm-4.5-flash`, `glm-4.6v-flash` |
| Chat path | `/chat/completions` |

Do not use the Coding Plan endpoint with a general API key. Do not store a real API key in this folder, source control, logs, or chat.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/zai/scanZaiSetup.js
```

The scanner checks repository source evidence and reports only whether optional local `ZAI_API_KEY` and `ZAI_MODEL` values are present. It never prints secret values and never makes a network request. The application may store provider credentials in its encrypted database configuration, so environment absence does not prove the provider is unconfigured.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/zai/scanZaiSetup.test.js
```

## Status meanings

- Code detected: generic OpenAI-compatible transport source was found.
- Environment values present: optional local environment values exist; this is not a connection test.
- Database provider configuration: not inspected by this scanner.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no API calls, file writes, provider activation, or deployment.
- Never expose API keys.
- Keep provider disabled until Master Admin approval.
- Verify the exact model ID and current Free pricing before use.
- Do not use a paid model or paid fallback for a FREE-only request.
- Check account-specific rate limits in Z.ai's console.
