# Google AI Studio model integration

Google AI Studio is the single Google model provider for this integration. Configure one server-side key:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
```

The key is never returned by status endpoints. Do not put it in frontend environment variables or commit it to source control.

## Authenticated API

The routes are mounted under the backend API prefix:

- `GET /ai/google-models` — list the 19 requested model entries and their setup status
- `GET /ai/google-models/:modelKey/status` — one model's safe configuration status
- `POST /ai/google-models/:modelKey/test` — perform a live provider check for a supported capability
- `POST /ai/google-models/:modelKey/generate` — text/multimodal generation and robotics requests
- `POST /ai/google-models/:modelKey/speech` — text-to-speech requests
- `POST /ai/google-models/:modelKey/embeddings` — embedding requests

All routes require the existing authentication middleware. Request/response transport encryption remains controlled by the existing central encryption configuration.

## Capability boundaries

Generation, robotics, TTS, embeddings and Live sessions use separate SDK surfaces. The Live API route currently exposes a session handshake through the application adapter; a browser/mobile client still needs to stream audio/video frames and handle server messages.

Catalogue states are deliberately distinct:
- `ID_VERIFIED_ENDPOINT_TEST_REQUIRED`: a documented candidate API model ID is present; live account access is not yet confirmed.
- `VERIFY_API_ID`: exact API model ID is not confirmed; calls are blocked.
- `NOT_AVAILABLE_IN_GEMINI_DEVELOPER_API`: the requested product is not currently exposed as this Gemini Developer API capability.

The requested Lyria Realtime and Gemini 4 Live names remain unavailable/unverified in this catalogue and are not falsely reported as ready. A display entry is not proof of API access.

## Local tests

```bash
npm run test:google-ai
```
