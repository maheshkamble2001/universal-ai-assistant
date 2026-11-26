# Setup 7 - Cohere

This folder documents Cohere's OpenAI Compatibility API using the repository's existing generic provider transport. Cohere Trial API keys are free but limited and are not permitted for production or commercial use.

## Provider details

- Provider: Cohere
- Compatibility API base URL: `https://api.cohere.ai/compatibility/v1`
- Chat endpoint: `/chat/completions`
- Authentication: Bearer Cohere API key
- Protocol: OpenAI-compatible Chat Completions
- Example model: `command-a-plus-05-2026`
- API key type for this FREE-only setup: Trial / Evaluation key only.

Official references:
- Compatibility API: https://docs.cohere.com/v2/docs/compatibility-api
- Trial keys and rate limits: https://docs.cohere.com/docs/rate-limits
- Pricing and trial restrictions: https://cohere.com/pricing
- Chat API and reasoning: https://docs.cohere.com/reference/chat
- Model details: https://docs.cohere.com/docs/command-a-plus

## Free trial limits (checked 26 November 2026)

Cohere documents evaluation/trial keys as free but limited:
- Trial keys are limited to **1,000 API calls per month**.
- Chat API trial limit is **20 requests per minute per model** for the listed current models.
- Trial API keys are not permitted for production or commercial use.
- Production API keys use pay-as-you-go billing; do not create or configure one for this FREE-only setup.
- Limits and model availability can change. Check the official rate-limit page and dashboard before use.

Cohere's Command A+ documentation currently states that `command-a-plus-05-2026` is free for trial and production keys until rate limits are reached. Trial-key restrictions still apply: the trial key is not a production/commercial entitlement.

## Model capabilities

The Command A+ model documentation lists:
- Reasoning
- Multilingual text
- Image inputs / vision
- Tool use
- Citations
- Structured outputs

Model capability does not mean the current application has every feature wired up. The existing generic transport sends text chat messages only. It does not currently send image payloads, tools, citations, structured response formats, or Cohere's dedicated `thinking` configuration.

The Cohere Compatibility API supports `reasoning_effort` values `none` and `high`, but the current generic transport does not send that field. Do not mark Thinking as enabled in this application until a separately reviewed implementation supports and tests it.

## Existing project integration

The repository contains a generic OpenAI-compatible request transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

Use the compatibility API base URL above, not the native Cohere v2 Chat API base. The generic transport appends `/chat/completions`, matching Cohere's compatibility endpoint.

Important compatibility note:
- The existing generic connection test calls `/models`.
- The compatibility guide documents Chat Completions; this setup does not assume the generic `/models` test works.
- A successful connection test is not a chat-generation test.
- Live chat verification requires explicit Master Admin approval.

## Configuration reference

When the Master Admin explicitly configures Cohere through the existing provider-management flow:

| Field | Value |
|---|---|
| Provider name | Cohere |
| Provider type | external |
| Base URL | `https://api.cohere.ai/compatibility/v1` |
| API key | Cohere Trial / Evaluation API key; store only through encrypted provider-key flow |
| Example model | `command-a-plus-05-2026` |
| Chat path | `/chat/completions` |
| Pricing classification | `FREE_TRIAL` (not permanent FREE and not production eligible) |

Do not use a Cohere Production API key for this FREE-only setup. Never store a real API key in this folder, source control, logs, or chat.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/cohere/scanCohereSetup.js
```

The scanner checks repository source evidence and reports only whether optional local `COHERE_API_KEY` and `COHERE_MODEL` values are present. It never prints secret values and never makes a network request. The application may store provider credentials in its encrypted database configuration, so environment absence does not prove the provider is unconfigured.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/cohere/scanCohereSetup.test.js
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
- Use only Trial / Evaluation keys for this setup.
- Do not use trial keys for production or commercial purposes.
- Do not configure paid Production keys, paid fallbacks, or automatic billing for this FREE-only setup.
- Track the 1,000 calls/month and 20 requests/minute/model trial limits.
