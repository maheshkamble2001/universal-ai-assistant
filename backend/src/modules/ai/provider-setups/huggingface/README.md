# Setup 9 - Hugging Face Inference Providers

This folder documents Hugging Face's routed Inference Providers API using the repository's existing OpenAI-compatible provider transport.

## Important FREE-only classification

**Classification: FREE with a very small monthly credit allowance (not unlimited).** The current official pricing page lists $0.10 monthly credits for Free users, subject to change. After those credits are exhausted, additional use requires purchased credits (pay-as-you-go). PRO users receive $2 monthly credits, but PRO is a paid subscription. Verify current balance and billing settings before use.

Official pricing: https://huggingface.co/docs/inference-providers/main/pricing

## Provider details

- Provider: Hugging Face Inference Providers
- API base URL: `https://router.huggingface.co/v1`
- Chat endpoint: `/chat/completions`
- Models endpoint: `/models`
- Authentication: Bearer Hugging Face fine-grained token
- Required token permission: `Make calls to Inference Providers`
- Protocol: OpenAI-compatible Chat Completions
- Pricing classification for a Free account: `FREE + LIMITED CREDITS` ($0.10/month currently documented; subject to change)
- No automatic free model assumption: model weights being open-source does not make hosted inference free.

Official references:
- Inference Providers overview and OpenAI compatibility: https://huggingface.co/docs/inference-providers/index
- Pricing and billing: https://huggingface.co/docs/inference-providers/main/pricing
- Token security: https://huggingface.co/docs/hub/security-tokens

## Model selection

The official documentation uses `deepseek-ai/DeepSeek-V4.1-Flash` as a getting-started example. This is an example model ID, not a promise of free inference. Actual provider availability and price are dynamic; inspect the model/provider listing and billing details before use.

Hugging Face routes requests to providers serving a selected model. The model ID can optionally include routing suffixes such as `:fastest` or `:cheapest`, or a specific provider suffix. These suffixes do not mean free.

## Existing project integration

The repository already has an OpenAI-compatible transport:
- `backend/src/utils/configuredProviderRequest.js`
- `backend/src/utils/testAiProvider.js`

Configuration:
- Base URL: `https://router.huggingface.co/v1`
- Provider type: `external`
- API key: fine-grained HF token, stored only through the existing encrypted provider-key flow.
- Model ID: choose an exact model currently served by an Inference Provider.
- Chat path: `/chat/completions`

The generic provider connection test calls `/models`, which is documented by the Hugging Face OpenAI-compatible API. A successful models check does not verify chat generation or model billing.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/huggingface/scanHuggingFaceSetup.js
```

The scanner checks repository source evidence and optional local `.env` values `HF_TOKEN` and `HF_MODEL`. It reports token presence only and never prints the token or makes network requests. The application may store provider credentials in its encrypted database configuration, which this scanner does not inspect.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/huggingface/scanHuggingFaceSetup.test.js
```

## Status meanings

- Code detected: generic OpenAI-compatible transport source was found.
- Token present: optional local environment token exists; this is not a connection test.
- Database provider configuration: not inspected.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety and billing

- Discovery only: no API calls, token creation, billing changes, file writes, or provider activation.
- Never store a real token in source control, this folder, logs, or chat.
- Keep provider disabled until explicit Master Admin approval.
- Do not classify open-weight models as free hosted inference.
- Use only within the available included $0.10 monthly Free credits; never spend beyond that allowance without explicit Master Admin approval.
- Do not enable pay-as-you-go, purchase credits, or a paid fallback without explicit Master Admin approval.
- Set and monitor spending limits before any paid use.
