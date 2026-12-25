# Ollama local AI provider

Ollama is registered as a **local** provider in the AI provider registry. Local inference does not consume a hosted model API quota. It is not literally unlimited: speed, context size, concurrency and model size are constrained by the machine's CPU, RAM, GPU/VRAM and storage.

## 1. Install and start Ollama

Install Ollama for Windows from https://ollama.com/download/windows, then start the Ollama application. The local API normally listens on `http://127.0.0.1:11434`.

## 2. Pull models

Run these commands in PowerShell:

```powershell
ollama pull qwen3:8b
ollama pull gemma3:4b
ollama list
```

- `qwen3:8b`: local text/chat model.
- `gemma3:4b`: local text and image-capable model.

Only pull models that fit the available hardware. Model catalogue entries are not proof that the model has been downloaded or that the current machine can run it.

## 3. Configure backend-new

Add the following to `backend-new/.env`:

```dotenv
OLLAMA_BASE_URL=http://127.0.0.1:11434/v1/
OLLAMA_TIMEOUT_MS=300000
```

Restart backend-new after changing the environment.

## 4. Verify

The Admin AI Providers registry should show **Ollama (Local)**. Run the connection test for each model. A successful test means the local Ollama endpoint responded and that exact model is installed.

If a model is missing, run its `ollama pull` command and test again.

## Scope and limitations

- This provider is local and does not require an inference API key.
- The local OpenAI-compatible API is used for chat generation; Ollama documents support for text, base64 image content, tools and other model-dependent features: https://docs.ollama.com/api/openai-compatibility.
- The Gemma 3 image modality is catalogue metadata; end-to-end image routing through Aether's input pipeline must still be verified before treating it as production-ready.
- This does not yet add local speech-to-text, audio understanding, video frame extraction or office-document parsers. Those require separate local utilities/providers and capability tests.
- Do not expose the Ollama port publicly. Keep it bound to localhost or protect it behind a trusted network boundary.
