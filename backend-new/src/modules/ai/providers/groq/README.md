# Groq Provider Setup

GroqCloud integration isolated inside the backend AI provider module, with provider-specific catalogue, client, setup factory and model entry points.

## Budget-selected catalogue

The catalogue is intentionally limited to the seven models selected for the user's ₹200 usage plan:

| Model | Purpose |
|---|---|
| GPT OSS 120B | Limited use for difficult reasoning |
| GPT OSS 20B | General chat and coding |
| GPT OSS Safeguard 20B | Safety and moderation |
| Llama Prompt Guard 2 22M | Low-cost prompt security checks |
| Llama Prompt Guard 2 86M | Additional prompt security checks |
| Whisper Large V3 | Transcription and translation |
| Whisper Large V3 Turbo | Lower-cost transcription |

The ₹200 figure is a usage target, not a prepaid balance or guaranteed invoice cap. Actual charges depend on token/audio consumption, taxes, currency conversion and the account's current Groq pricing. Configure application-side usage limits and alerts; do not assume the provider will hard-stop at ₹200.

## Environment

Set `GROQ_API_KEY` in `backend-new/.env`. The key is server-only and must never be returned to frontend clients or written to logs.

## Structure

- `catalog/model-catalog.js`: selected model metadata
- `client/createGroqClient.js`: SDK client and credential resolution
- `core/groqModelSetupFactory.js`: capability-aware setup factory
- `models/<model-key>/setup.js`: individual model setup entry points

## Capabilities

- Chat completions: GPT OSS 20B and GPT OSS 120B
- Safety/moderation: GPT OSS Safeguard and Llama Prompt Guard 2
- Audio transcription: Whisper Large V3 and Turbo
- Audio translation: Whisper Large V3

Account-specific availability is discovered through Groq's Models API. A catalogue entry is not proof that a model is enabled for a particular account. Availability and billing depend on the Groq account and current plan.

## Notes

- The setup factory uses the installed `groq-sdk`; it does not add another dependency.
- Audio operations require caller-supplied file streams. No audio is persisted by this setup.
- Deprecated model IDs are intentionally excluded.
