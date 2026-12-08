# Groq External Setup

Provider-independent GroqCloud integration, kept outside backend application modules.

## Environment

Set `GROQ_API_KEY` in `backend-new/.env`. The key is server-only and must never be returned to frontend clients or written to logs.

## Structure

- `catalog/model-catalog.js`: documented model metadata
- `client/createGroqClient.js`: SDK client and credential resolution
- `core/groqModelSetupFactory.js`: capability-aware setup factory
- `models/<model-key>/setup.js`: individual model setup entry points

## Capabilities

- Chat completions: GPT OSS, Qwen, MiniMax, Muse Spark
- Safety/moderation: GPT OSS Safeguard and Llama Prompt Guard
- Audio transcription: Whisper Large V3 and Turbo
- Audio translation: Whisper Large V3
- Text-to-speech: Orpheus English and Arabic Saudi

Account-specific availability is discovered through Groq's Models API. A catalogue entry is not proof that a model is enabled for a particular account. Preview/enterprise model availability and billing depend on the Groq account.

## Notes

- The setup factory uses the installed `groq-sdk`; it does not add another dependency.
- Audio operations require caller-supplied file streams. No audio is persisted by this setup.
- Orpheus supports WAV output and has a short input limit documented by Groq.
- Deprecated model IDs (including the retired Compound IDs and legacy PlayAI TTS IDs) are intentionally excluded.
