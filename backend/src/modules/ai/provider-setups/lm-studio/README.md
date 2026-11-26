# Setup 10 - LM Studio (Local AI)

This folder documents LM Studio's local OpenAI-compatible server using the repository's existing local-provider transport.

## Provider details

- Provider: LM Studio
- Provider type: `local`
- Default base URL: `http://127.0.0.1:1234/v1`
- Chat endpoint: `/chat/completions`
- Models endpoint: `/models`
- API key: not required when LM Studio server authentication is disabled.
- Pricing: free local application; local inference uses the user's own hardware and electricity. Model licensing varies by model.

Official references:
- OpenAI-compatible endpoints: https://lmstudio.ai/docs/developer/openai-compat
- API quickstart and server authentication: https://lmstudio.ai/docs/developer/rest/quickstart
- Developer documentation: https://lmstudio.ai/docs/developer

## Existing project integration

The project already has the required generic local-provider path:
- `backend/src/utils/providerUrlSecurity.js` restricts local providers to loopback addresses.
- `backend/src/utils/configuredProviderRequest.js` sends OpenAI-compatible `POST /chat/completions` requests and omits Bearer authentication for local providers.
- `backend/src/utils/testAiProvider.js` checks `GET /models`.

LM Studio documents both `GET /v1/models` and `POST /v1/chat/completions`. Therefore the documented default URL matches the existing transport path.

## Authentication compatibility warning

LM Studio's local server does not require authentication by default, but it can be configured to require an API token. The current project generic local-provider transport does not send an LM Studio token for `provider_type: local`.

For this setup, keep the LM Studio server bound to loopback and do not enable its API-token requirement unless a separately reviewed code change adds secure local-token support. Never expose the unauthenticated server to a LAN or public network.

## Hardware and model selection

The user's previously described computer has 4 GB RAM, integrated graphics, CPU-only operation, and limited free disk space. LM Studio and model inference may exceed these resources.

- Do not recommend or download a model automatically.
- Do not assume a model will run based only on its parameter count or download size.
- Check available disk space, RAM, model quantization, context length, and runtime requirements before selecting a model.
- Large models (7B, 34B, 70B) are not suitable recommendations for this low-memory machine.
- Even small models may be slow or fail when Windows and other applications consume most available RAM.

## Manual setup (Master Admin only)

Only after resource checks and explicit Master Admin approval:

1. Download LM Studio from its official website: https://lmstudio.ai/
2. Install and open LM Studio.
3. Select a model only after checking its hardware requirements and license.
4. Open the Developer tab and start the local server.
5. Keep the server on loopback/local-only; do not enable network access.
6. Configure the existing provider-management screen:

| Field | Value |
|---|---|
| Provider name | LM Studio Local |
| Provider type | `local` |
| Base URL | `http://127.0.0.1:1234/v1` |
| API key | Leave empty |
| Model ID | Exact identifier shown by LM Studio's local `/v1/models` endpoint |

7. Keep the provider disabled until the Master Admin reviews and explicitly enables it.
8. Only then run the existing connection test and separately test a chat completion.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/lm-studio/scanLmStudioSetup.js
```

The scanner checks source files and optional local `.env` values `LM_STUDIO_BASE_URL` and `LM_STUDIO_MODEL`. It does not print secrets, inspect the local database, call the LM Studio server, install software, or download models.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/lm-studio/scanLmStudioSetup.test.js
```

## Status meanings

- Code detected: local URL validation and generic provider transport source were found.
- Environment values present: optional local values exist; this does not prove LM Studio is installed or running.
- Model installed / loaded: not inspected.
- Database provider configuration: not inspected.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no installation, model download, server start, file writes, or network requests.
- Use loopback-only URLs and do not expose the server to a network.
- Leave LM Studio API authentication disabled only while the server remains loopback-only; current generic local transport cannot send its token.
- Never store tokens or secrets in this folder.
- Keep provider disabled until Master Admin approval.
- Preserve existing authentication, authorization, URL security, encryption, and audit controls.
