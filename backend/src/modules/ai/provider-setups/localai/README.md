# Setup 11 - LocalAI (Self-hosted AI Runtime)

This folder documents LocalAI as a self-hosted local inference server using the repository's existing OpenAI-compatible local-provider transport.

## Provider details

- Provider: LocalAI
- Provider type: `local`
- Default API base URL: `http://127.0.0.1:8080/v1`
- Chat endpoint: `/chat/completions`
- Models endpoint: `/models`
- API format: OpenAI-compatible (also supports other API formats).
- Software license: LocalAI core is MIT-licensed open-source software.
- Inference cost: no hosted API fee for local inference; uses local hardware, electricity, disk and model/backend downloads.
- Model licenses and terms vary by model. Open weights do not automatically mean unrestricted commercial use.

Official references:
- Overview and license: https://localai.io/docs/overview/
- Quickstart and API: https://localai.io/docs/start/quickstart/
- Model gallery and hardware fit estimates: https://localai.io/docs/models/
- Authentication and authorization: https://localai.io/docs/features/authentication/

## Existing project integration

The repository already has a generic local-provider path:
- `backend/src/utils/providerUrlSecurity.js` restricts local provider URLs to loopback destinations.
- `backend/src/utils/configuredProviderRequest.js` sends OpenAI-compatible chat requests and omits external Bearer-key handling for local providers.
- `backend/src/utils/testAiProvider.js` checks the compatible `/models` endpoint.

LocalAI documents OpenAI-compatible API routes and examples using `http://localhost:8080`. The configured base URL includes `/v1` so the existing generic transport can append `/chat/completions` and `/models`.

## Critical network security warning

LocalAI's quickstart warns that the server may listen on all interfaces with authentication off by default. Do not expose it to a LAN, public network, reverse proxy, or internet in this project setup.

- Configure the LocalAI server to bind to loopback only before connecting it.
- Keep the provider URL as `http://127.0.0.1:8080/v1`.
- The current generic local-provider transport does not send a LocalAI API token. Do not enable token-required server authentication and assume this project will pass it; token support needs a separately reviewed implementation.
- Do not weaken the existing provider URL security checks.

## Hardware and model selection

The user's previously described PC has 4 GB RAM, integrated graphics, CPU-only operation and limited free disk space. LocalAI can run CPU-only, but that does not mean every model fits or performs acceptably.

- Do not install LocalAI or download a model automatically.
- Check free disk space and RAM first.
- Use LocalAI's hardware-fit/model-size estimates where available before selecting a model.
- Large models (7B, 34B, 70B) are not suitable recommendations for this low-memory computer.
- Even small models may be slow or fail because Windows and other applications need memory too.
- Model download size is not the same as runtime RAM requirement; context length, quantization and backend overhead matter.
- Review each model's license before commercial use.

## Manual setup (Master Admin only)

Only after resource checks and explicit Master Admin approval:

1. Review the official installation options for Windows: https://localai.io/docs/
2. Install LocalAI using an approved method; do not assume Docker is available or lightweight.
3. Start LocalAI with a loopback-only bind configuration and keep it off the LAN.
4. Use the model gallery's hardware-fit information before choosing a model. Accept/download a model only after explicit approval.
5. Confirm the server's local API is available.
6. Configure the existing provider-management screen:

| Field | Value |
|---|---|
| Provider name | LocalAI Local |
| Provider type | `local` |
| Base URL | `http://127.0.0.1:8080/v1` |
| API key | Leave empty for this local transport |
| Model ID | Exact ID returned by LocalAI's `/v1/models` endpoint |

7. Keep the provider disabled until the Master Admin reviews and explicitly enables it.
8. Only then run the existing connection test and separately test chat completion.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/localai/scanLocalAiSetup.js
```

The scanner checks repository source files and optional local `.env` values `LOCALAI_BASE_URL` and `LOCALAI_MODEL`. It reports only whether `LOCALAI_API_KEY` is present, never its value. It does not inspect the local database, contact LocalAI, install software, download models, or start a server.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/localai/scanLocalAiSetup.test.js
```

## Status meanings

- Code detected: local URL validation and generic provider transport source were found.
- Environment values present: optional local values exist; this does not prove LocalAI is installed or running.
- Server running / model installed: not inspected.
- Database provider configuration: not inspected.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no installation, model download, server start, file writes or network requests.
- Bind the LocalAI server to loopback only; never expose an unauthenticated instance.
- Current generic local transport does not send a LocalAI API token.
- Never store tokens or secrets in this folder.
- Keep provider disabled until Master Admin approval.
- Preserve existing authentication, authorization, URL security, encryption and audit controls.
