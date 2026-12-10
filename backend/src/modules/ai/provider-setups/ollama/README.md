# Setup 8 - Ollama (Local AI)

This folder documents a local Ollama server connected through the repository's existing OpenAI-compatible provider transport. Ollama is free local software; model downloads and local inference use the user's own disk, RAM, CPU/GPU, and electricity. This setup does not install Ollama, download models, start a server, enable a provider, or make network requests.

## Provider details

- Provider: Ollama (local runtime)
- Local OpenAI-compatible base URL: `http://127.0.0.1:11434/v1`
- Chat endpoint: `/chat/completions`
- Authentication: not required by local Ollama; the generic local provider transport omits Bearer auth.
- Provider type: `local`
- API compatibility: OpenAI Chat Completions subset.
- Local API key: none.

Official references:
- Ollama API introduction: https://github.com/ollama/ollama/blob/main/docs/api/introduction.mdx
- OpenAI compatibility: https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx
- Windows installation: https://ollama.com/download/windows
- Model library: https://ollama.com/library

## Hardware note - low-memory PCs

The user's previously described PC has 4 GB RAM, integrated graphics, CPU-only operation, and limited free disk space. Large models such as 7B, 34B, 70B are not suitable for that machine.

A small model may be tried only if sufficient disk and memory are available:
- Suggested first experiment: `llama3.2:1b` (published download size about 1.3 GB).
- This is a small capability model; it will not match hosted 70B-class reasoning.
- Windows, the backend, and other applications also need RAM. Even a 1B model may be slow or fail under memory pressure on a 4 GB system.
- Keep model context/output modest. Do not download a model unless the Master Admin confirms free disk space and explicitly approves.
- Model size is not equal to total runtime RAM use; actual use also depends on context length, quantization, and runtime overhead.

## Existing project integration

The repository already supports local provider URLs:
- `backend/src/utils/providerUrlSecurity.js` allows `provider_type: local` only for loopback destinations (`localhost`, `127.0.0.1`, or `::1`).
- `backend/src/utils/configuredProviderRequest.js` sends OpenAI-compatible `/chat/completions` requests and omits external Bearer-key handling for local providers.
- `backend/src/utils/testAiProvider.js` tests `/models`; Ollama's OpenAI-compatible API documents a local models endpoint.

This setup uses the base URL `http://127.0.0.1:11434/v1` so the generic transport appends `/chat/completions` or `/models` as appropriate. A source-level compatibility finding is not a live connection test.

## Manual setup (Master Admin only)

Only after checking disk/RAM and explicit Master Admin approval:

1. Install Ollama from the official Windows download page.
2. Start Ollama using its normal desktop application/service.
3. In a terminal, download a small model only if there is enough disk space:
   ```powershell
   ollama pull llama3.2:1b
   ```
4. Check the model list:
   ```powershell
   ollama list
   ```
5. Configure the existing provider-management screen with:
   - Provider name: `Ollama Local`
   - Provider type: `local`
   - Base URL: `http://127.0.0.1:11434/v1`
   - Model ID: `llama3.2:1b` (only if that exact model is installed)
   - API key: leave empty
6. Keep the provider disabled until the Master Admin reviews and explicitly enables it.
7. Use the existing connection test, then separately test a chat completion with Master Admin approval.

Do not use `0.0.0.0`, a LAN IP, a public hostname, or an externally reachable Ollama server for this local-only configuration. The provider URL security layer intentionally restricts local providers to loopback.

## Read-only scanner

Run from the backend directory:

```powershell
node src/modules/ai/provider-setups/ollama/scanOllamaSetup.js
```

The scanner inspects source files and optional local `.env` values `OLLAMA_BASE_URL` and `OLLAMA_MODEL`. It never prints secret values (no key is required), never checks or downloads models, never starts Ollama, and never makes network requests. The provider may instead be configured in the encrypted/local database, which this scanner does not inspect.

Run scanner tests:

```powershell
node --test src/modules/ai/provider-setups/ollama/scanOllamaSetup.test.js
```

## Status meanings

- Code detected: local URL validation and generic OpenAI-compatible transport source were found.
- Environment values present: optional local environment values exist; this is not proof that Ollama is running.
- Installed model: not inspected by this scanner.
- Database provider configuration: not inspected by this scanner.
- Connection tested / chat tested: false until the Master Admin separately approves and performs live verification.

## Safety

- Read-only discovery only; no installation, model download, file writes, process start, or network requests.
- No API key or secret is required for the local Ollama endpoint.
- Keep provider disabled until Master Admin approval.
- Use loopback-only URLs; do not expose the Ollama server to a network.
- Do not download models automatically.
- Keep existing authentication, authorization, URL security, encryption, and audit controls intact.
