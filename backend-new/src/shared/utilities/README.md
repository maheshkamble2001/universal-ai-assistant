# Shared Utilities

Reusable utilities intended to be consumed across Aether modules belong here.

## Claude Haiku task utilities

`claudeHaikuTaskUtilities.js` provides a reusable catalog of 66 Claude Haiku 5.5 task utilities, grouped by task size:

- **Micro:** single-step text, language and communication tasks.
- **Small:** focused extraction, classification, summarization and document tasks.
- **Medium:** structured analysis, planning, software and data tasks.
- **Large:** broad reports, project plans, architecture and workflow design.
- **Complex:** task decomposition, multi-step solution design, root-cause analysis and execution blueprints.

Each catalog entry includes a stable ID, instruction, task level and category. The request builder validates supported text, image and PDF content blocks, context, token budget, effort, tools and optional JSON Schema output.

### Capability boundary

These helpers prepare requests for Claude Haiku; they do not themselves execute external tools, browse the web, run code, fetch URLs, transcribe audio/video, or parse unsupported file formats. Complex task entries describe reasoning/planning capabilities, not autonomous multi-step execution. Actual execution requires Aether's task pipeline and explicitly available tools. Unsupported modalities must remain unsupported rather than being silently routed to another provider.

Keep provider-specific API adapters and model capability definitions in their provider modules. Shared utilities may depend on provider-neutral contracts; Claude Haiku-specific task helpers belong here when reusable across Aether modules.

## Provider/model attachment

The 66 Claude Haiku task utilities are attached to the `anthropic:claude-haiku-5-5` model entry in the Anthropic provider catalogue. The provider model registry and aggregate AI provider registry expose those utility descriptors on that model's metadata. Other models receive an empty utility list unless their own provider catalogue explicitly assigns compatible utilities; no cross-model inheritance is assumed.

## Google Gemini task utilities

`googleGeminiTaskUtilities.js` provides model-specific reusable task descriptors and request helpers only for the nine Google AI Studio models whose minimal API probes passed in the current project verification.

- **Generation:** Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemini 3 Flash, Gemma 4 26B and Gemma 4 31B.
- **Robotics:** Gemini Robotics ER 2 Preview has the generation tasks plus robotics-oriented planning and spatial-reasoning descriptors.
- **Text-to-speech:** Gemini 3.1 Flash TTS and Gemini 2.5 Flash TTS use the configured speech-generation setup.
- **Embeddings:** Gemini Embedding 2 uses the configured embedding setup.

The utilities call only the matching model setup method (`generateContent`, `generateSpeech`, or `embedContent`). Multimodal generation parts are passed through as caller-supplied SDK content; this helper does not parse files, fetch URLs, or guarantee that every MIME type is accepted by every model. TTS utilities return the provider response and do not claim audio rendering or playback in Aether. Embedding utilities return vectors for the caller to store or use.

Models restricted for new projects, live models without a verified handshake, and Lyria without its dedicated adapter receive no utilities. A minimal API probe confirms only that the tested endpoint accepted a minimal request; it does not certify every task or modality. These utilities are not yet integrated into the Aether Task Execution Pipeline.


## Groq model task utilities

`groqTaskUtilities.js` defines model-specific task descriptors for the seven Groq models registered in the backend Groq catalogue. It excludes the removed Orpheus Arabic Saudi, Orpheus English, and Qwen 3.8 27B models.

- **GPT OSS 120B and 20B:** conversational responses, summarization, information extraction, code generation, and reasoned analysis.
- **GPT OSS Safeguard 20B:** content safety review and policy classification request templates.
- **Llama Prompt Guard 2 22M and 86M:** prompt-injection review and untrusted-input screening request templates.
- **Whisper Large V3:** audio transcription and audio-to-English translation.
- **Whisper Large V3 Turbo:** audio transcription.

Utilities route only through the matching configured model setup methods: `generateContent`, `moderateContent`, `transcribeAudio`, or `translateAudio`. Audio files/streams must be supplied by the caller; these helpers do not parse, fetch, store, or play audio. Text moderation/security helpers return the provider's response without inventing a local verdict or claiming a certified safety decision. Catalogue membership does not guarantee account availability; run the Groq model verification script separately. These utilities are not yet integrated into the Aether Task Execution Pipeline.
