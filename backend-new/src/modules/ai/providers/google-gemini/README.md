# Google AI Studio Provider Setup

This directory owns the Google AI Studio / Gemini Developer API integration inside the backend modular monolith. The setup uses the SDK dependency declared by `backend-new/package.json` and exposes provider-specific adapters to the AI application layer.

## Structure

- `catalog/model-catalog.js` — model metadata and API capability declarations
- `core/googleAIModelSetupFactory.js` — model setup lifecycle and capability-specific operations
- `client/createGoogleGeminiClient.js` — SDK-neutral client construction and credential resolution
- `models/` — existing model-specific setups (including Gemini Embedding 001)
- `index.js` — public exports

## Configuration

Set one server-side environment variable:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
```

The setup also recognizes legacy aliases `GOOGLE_API_KEY` and
`GOOGLE_GENAI_API_KEY`. Never expose these values to the browser or commit them.

## Capabilities

The shared setup exposes:
- `generateContent` for supported text/multimodal generation and robotics models
- `generateSpeech` for text-to-speech models
- `embedContent` for embedding models
- `connectLive` for Gemini Live session setup
- `connectMusic` for Lyria Realtime session setup
- `testConnection` for capability-specific provider checks

Live and Lyria setup methods establish provider sessions only. Persistent audio/video
streaming must be handled by a separately authenticated WebSocket gateway in the
consuming backend; the HTTP handshake endpoints are not a streaming proxy.

Model IDs in the catalogue are candidates that still require a real credential-backed
test against the user's Google AI Studio account. A catalogue entry is not proof of
entitlement or live availability. Unverified entries must remain blocked.

## Existing model setups

The model-specific folders under `models/` remain independent. The shared catalogue
currently includes the requested 19 model entries while preserving the existing
Gemini Embedding 001 setup.

## Account-scoped verification

From `backend-new/`, after setting `GEMINI_API_KEY` in its local `.env` file:

```bash
npm run verify:google-ai-models
```

This performs a read-only `v1beta/models` inventory and compares the returned
model IDs and supported generation methods with the catalogue. It does not
generate content or consume model-generation quota.

For minimal generation, TTS, and embedding calls:

```bash
npm run verify:google-ai-models:probe
```

The probe can consume API quota and may incur charges according to the Google
AI Studio project's plan. It does not attempt Live or Lyria sessions; those
require dedicated realtime/music tests. A model appearing in the model list
does not guarantee that generation is enabled for the project, so only a
successful probe is considered runtime-verified.

For Live API and Lyria Realtime session-establishment checks:

```bash
npm run verify:google-ai-live
```

This opens and immediately closes each configured realtime session. A successful
handshake is not a sustained media-streaming, translation-quality, transcription-
accuracy, or music-output test.
