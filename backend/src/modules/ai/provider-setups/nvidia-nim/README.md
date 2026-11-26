# Setup 5 - NVIDIA NIM

This folder documents NVIDIA-hosted NIM API access through the existing OpenAI-compatible provider transport. It does not create credentials, install packages, enable a provider, or make network requests.

## Provider details

- Provider: NVIDIA NIM (hosted API catalog)
- API base URL: `https://integrate.api.nvidia.com/v1`
- Chat endpoint: `/chat/completions`
- Authentication: Bearer NVIDIA API key
- API format: OpenAI-compatible Chat Completions
- Free access: NVIDIA Developer Program members can access hosted NIM endpoints for development, testing, research, and prototyping. This is not an unlimited production entitlement.
- Rate limits vary by model/account and should be checked in the NVIDIA API Catalog account/model page. Do not assume a fixed request or token quota.

Official references:
- NIM LLM API reference: https://docs.api.nvidia.com/nim/reference/llm-apis
- NVIDIA NIM product FAQ: https://docs.api.nvidia.com/nim/docs/product
- NIM developer access: https://developer.nvidia.com/nim
- API Catalog: https://build.nvidia.com/explore/discover
- Example free endpoint (GPT-OSS 20B): https://build.nvidia.com/openai/gpt-oss-20b

## Free-only model selection

- Select only models explicitly marked **Free Endpoint** in the NVIDIA API Catalog at the time of use.
- Example currently documented as a Free Endpoint: `openai/gpt-oss-20b`. Availability and eligibility must be rechecked in the user's own account before use.
- Do not infer that every model listed in the NIM catalog is free.
- Hosted developer access is for evaluation/prototyping. Production use requires the applicable NVIDIA AI Enterprise entitlement/license.
- Never configure a paid fallback for this FREE-only setup.

## Existing project integration

The repository contains a generic OpenAI-compatible request transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

The configured chat transport can use the base URL above and append `/chat/completions`. NVIDIA's official LLM API reference documents this endpoint as OpenAI-compatible.

Important limitation: the existing generic provider connection test checks `/models`. The NVIDIA LLM API reference used for this setup documents `/v1/chat/completions`; this setup does not assume that a compatible `/v1/models` endpoint is available. A successful generic `/models` test is therefore not established. Live chat verification must be handled separately after explicit Master Admin approval.

## Configuration reference

When the Master Admin explicitly configures NVIDIA NIM through the existing provider-management flow:

| Field | Value |
|---|---|
| Provider name | NVIDIA NIM |
| Provider type | external |
| Base URL | `https://integrate.api.nvidia.com/v1` |
| API key | NVIDIA API key; store only through existing encrypted provider-key flow |
| Model | Exact model ID marked Free Endpoint, e.g. `openai/gpt-oss-20b` after account verification |
| Chat path | `/chat/completions` |

The generic transport sends `Authorization: Bearer <token>`. Do not store a real API key in this folder, source control, logs, or chat.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/nvidia-nim/scanNvidiaNimSetup.js
```

The scanner checks repository source evidence and reports only whether optional local `NVIDIA_API_KEY` and `NVIDIA_MODEL` values are present. It never prints secret values and never makes a network request. The application may store provider credentials in its encrypted database configuration, so environment absence does not prove the provider is unconfigured.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/nvidia-nim/scanNvidiaNimSetup.test.js
```

## Status meanings

- Code detected: generic OpenAI-compatible transport source was found.
- Environment values present: optional local environment values exist; this is not a connection test.
- Database provider configuration: not inspected by this scanner.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no API calls, file writes, provider activation, or deployment.
- Never expose API tokens.
- Keep provider disabled until Master Admin approval.
- Verify model Free Endpoint status and account-specific rate limits before use.
- Do not use production workloads under the free developer/prototyping entitlement.
- Never silently route a FREE-only request to a paid model or paid fallback.
