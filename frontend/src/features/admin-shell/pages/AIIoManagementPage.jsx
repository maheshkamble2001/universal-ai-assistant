import { useMemo, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { AETHER_MANAGEMENTS } from "../data/aetherManagementData";

const INPUT_GROUPS = [
  ["Text & Language", ["Plain text","Rich text","Markdown","HTML","XML","Natural-language prompt","Chat conversation","System instructions","Multilingual text"]],
  ["Images", ["JPEG / JPG","PNG","GIF","WEBP","BMP","TIFF","SVG","Image URL","Multiple images","Image sequence"]],
  ["Audio", ["MP3","WAV","AAC","M4A","FLAC","OGG","OPUS","Audio URL","Live audio stream","Speech input"]],
  ["Video", ["MP4","MOV","AVI","MKV","WEBM","Video URL","Live video stream","Video frames"]],
  ["Documents", ["PDF","DOC","DOCX","TXT","RTF","ODT","EPUB"]],
  ["Spreadsheets & Data", ["CSV","XLS","XLSX","ODS","JSON","JSONL","YAML","TOML","SQL data"]],
  ["Presentations", ["PPT","PPTX","ODP","Presentation slides"]],
  ["Code & Development", ["JavaScript","TypeScript","Python","Java","C / C++","C#","PHP","Go","Rust","HTML / CSS","SQL","Source repository","Code archive"]],
  ["Web & External Data", ["HTTP / HTTPS URL","Website content","API response","Webhook payload","RSS / Atom","Database records","Cloud storage reference"]],
  ["Archives", ["ZIP","TAR","GZ","7Z","RAR"]],
  ["Structured & Specialized", ["Coordinates / GPS","Geospatial data","Sensor data","Time series","Tabular data","Graph data","Knowledge graph","Binary data","Robotics / motion data"]],
].map(([category, names]) => ({ category, names }));

const OUTPUT_GROUPS = [
  ["Text & Language", ["Plain text","Rich text","Markdown","HTML","XML","Multilingual response","Chat response","Summary","Translation"]],
  ["Structured Data", ["JSON","JSON Schema","JSONL","CSV","YAML","XML","SQL","Tabular data"]],
  ["Images", ["PNG","JPEG","WEBP","SVG","Image generation","Image editing","Image variation"]],
  ["Audio", ["MP3","WAV","Speech","Text-to-speech","Audio generation","Audio translation"]],
  ["Video", ["MP4","WEBM","Video generation","Video editing","Video summary"]],
  ["Documents", ["PDF","DOCX","TXT","RTF","Markdown","EPUB"]],
  ["Spreadsheets", ["XLSX","CSV","ODS"]],
  ["Presentations", ["PPTX","ODP","PDF slides"]],
  ["Development", ["Source code","Scripts","Configuration files","API definitions","SQL scripts","Project structures","Software packages"]],
  ["Visual & Analytical", ["Charts","Graphs","Diagrams","Flowcharts","Reports","Dashboards","Data visualizations"]],
  ["Actions & Execution", ["API call result","Tool execution result","Database operation result","File operation result","Workflow result","Automation result"]],
].map(([category, names]) => ({ category, names }));

const PROCESSING = [
  ["Read & understand", "Read, parse, understand, inspect, extract, analyze"],
  ["Prepare & validate", "Validate, normalize, classify, detect format, sanitize"],
  ["Transform", "Convert, compress, decompress, translate, transcribe, transform"],
  ["Create & modify", "Generate, edit, merge, split, redact, enrich"],
  ["Deliver", "Preview, render, export, package, verify integrity"],
];

const COMPATIBILITY = [
  { provider: "Anthropic", model: "Claude Haiku 5.5", input: "Text, JPEG, PNG, GIF, WEBP, PDF; structured data as text; tool definitions", output: "Text, tool-use requests, structured JSON", status: "Documented in project capability notes", caveat: "No native audio/video or Office document input; no native generated media files." },
  { provider: "Google Gemini", model: "9 probe-passed models", input: "Model-specific; generation, robotics, TTS and embedding tasks are catalogued", output: "Model-specific text, speech or embedding response", status: "Minimal API probe passed; task catalogue is model-specific", caveat: "A minimal probe does not verify every modality or task. Live metadata-only models are excluded." },
  { provider: "Groq", model: "GPT OSS 120B / 20B", input: "Text conversation and prompt", output: "Text response", status: "Configured model setup + utility tests passed", caveat: "Do not infer image/audio support for these text models." },
  { provider: "Groq", model: "GPT OSS Safeguard 20B", input: "Text for moderation", output: "Moderation response", status: "Configured model setup + utility tests passed", caveat: "Provider response is not a certification or guarantee." },
  { provider: "Groq", model: "Llama Prompt Guard 2 22M / 86M", input: "Untrusted text / prompt", output: "Prompt-security moderation result", status: "Configured model setup + utility tests passed", caveat: "Use as a screening signal, not the only security control." },
  { provider: "Groq", model: "Whisper Large V3", input: "Caller-supplied audio file", output: "Transcription or translated text", status: "Configured model setup + utility tests passed", caveat: "Audio bytes are supplied by the caller; utility does not fetch or store files." },
  { provider: "Groq", model: "Whisper Large V3 Turbo", input: "Caller-supplied audio file", output: "Transcription text", status: "Configured model setup + utility tests passed", caveat: "Audio bytes are supplied by the caller; utility does not fetch or store files." },
];

const UTILITIES = [
  { provider: "Anthropic", file: "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", tests: "claudeHaikuTaskUtilities.test.js", detail: "66 task utility descriptors across Micro, Small, Medium, Large and Complex levels." },
  { provider: "Google Gemini", file: "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", tests: "googleGeminiTaskUtilities.test.js", detail: "Model-specific generation, robotics, text-to-speech and embedding utilities for nine probe-passed models." },
  { provider: "Groq", file: "backend-new/src/shared/utilities/groqTaskUtilities.js", tests: "groqTaskUtilities.test.js", detail: "19 model-specific task utilities across seven configured models." },
  { provider: "Universal", file: "backend-new/src/modules/ai/services/universalInputIntake.js", tests: "universalInputIntake.test.js", detail: "Provider-neutral metadata intake for text, structured data, file references and validated URLs; not a file parser." },
];

const WORKFLOWS = [
  ["Input Intake", "Receive text, file references, URLs and structured data; validate metadata and limits."],
  ["Input Normalization", "Detect type, encoding and modality; map accepted input into a canonical context package."],
  ["Capability Negotiation", "Compare task requirements with verified provider/model capabilities and constraints."],
  ["Provider Request Adaptation", "Map the canonical request into the selected provider's request format."],
  ["Output Normalization", "Classify provider responses and map text, structured data, tool calls and artifacts."],
  ["Output Delivery", "Validate, preview and deliver the supported result with limitations clearly stated."],
];

const TABS = [
  ["overview","Overview"],["formats","Format Catalogue"],["input","Input Types"],["output","Output Types"],["processing","Processing"],
  ["compatibility","Compatibility"],["utilities","Utilities & Files"],["workflows","Workflows"],
];

function Stat({ label, value }) {
  return <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p></div>;
}

const TYPE_RESOURCES = {
  "Text & Language": {
    providers: ["Anthropic / Claude Haiku 5.5", "Google Gemini: Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B/31B, Gemini 3 Flash (generation)", "Groq: GPT OSS 120B, GPT OSS 20B"],
    functionality: ["Read and understand text", "Question answering and chat", "Summarize, classify and extract information", "Translate and rewrite text", "Generate structured text and code"],
    utilities: ["Claude Haiku: 66 task utility descriptors", "Gemini: model-specific generation utilities", "Groq: chat, summary, extraction, code and analysis utilities"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js", "backend-new/src/modules/ai/services/universalInputIntake.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js", "backend-new/src/modules/ai/providers/groq/utility.js"],
    status: "Provider-specific text utilities exist. Utility-to-Aether Task Execution Pipeline integration is not yet complete."
  },
  "Images": {
    providers: ["Anthropic / Claude Haiku 5.5 (JPEG, PNG, GIF, WEBP input)", "Google Gemini (only model-specific capabilities; probe does not certify all image tasks)"],
    functionality: ["Image input and visual understanding where model supports it", "Multiple-image context forwarding", "Image URL intake as metadata only until a fetch/processor is implemented", "Image generation/editing requires a dedicated image provider or tool"],
    utilities: ["Universal Input Intake accepts file-reference metadata; it does not decode image bytes.", "No general image-processing utility is registered in this catalogue."],
    files: ["backend-new/src/modules/ai/services/universalInputIntake.js", "backend-new/src/modules/ai/services/universalInputIntake.test.js", "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js"],
    status: "Claude image input formats are documented. Image processing/generation utilities are not established here; Gemini modality support needs task-level verification."
  },
  "Audio": {
    providers: ["Groq / Whisper Large V3", "Groq / Whisper Large V3 Turbo", "Google Gemini TTS models (speech generation only)"],
    functionality: ["Audio transcription", "Audio-to-English translation (Whisper Large V3)", "Text-to-speech on configured Gemini TTS models", "Live audio is not enabled by the current utility catalogue"],
    utilities: ["Groq: audio-transcription and audio-translation", "Gemini: text-to-speech utilities on the two configured TTS models"],
    files: ["backend-new/src/shared/utilities/groqTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.test.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js"],
    setup: ["backend-new/src/modules/ai/providers/groq/models/whisper-large-v3/setup.js", "backend-new/src/modules/ai/providers/groq/models/whisper-large-v3-turbo/setup.js", "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js"],
    status: "Audio task utilities exist for the listed configured models. Supported audio containers and size limits must be checked against provider setup."
  },
  "Video": {
    providers: ["No video parser or video-processing adapter is registered in the Universal Input Intake service.", "Google Gemini model catalogue includes video modality on selected models, but the minimal probe does not verify video task compatibility."],
    functionality: ["Accept video file metadata and references", "Video frame extraction, audio/video synchronization, summarization and transcription require dedicated media processing", "Do not send arbitrary video files to a model based only on modality metadata"],
    utilities: ["Universal Input Intake: metadata validation only", "No video parsing, frame extraction or video summarization utility is registered in the listed task utility catalogues."],
    files: ["backend-new/src/modules/ai/services/universalInputIntake.js", "backend-new/src/modules/ai/services/universalInputIntake.test.js", "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"],
    setup: ["backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js"],
    status: "Video metadata can be received; video decoding/frame extraction and model-level video processing have not been verified as an end-to-end workflow."
  },
  "Documents": {
    providers: ["Anthropic / Claude Haiku 5.5 (PDF input)", "Google Gemini (model-specific; file-level support not certified by minimal probe)"],
    functionality: ["PDF input to Claude", "Text extraction and understanding only where a parser/adapter provides text", "DOC/DOCX/RTF/ODT/EPUB processing requires format-specific processors"],
    utilities: ["Universal Input Intake records file metadata; it does not parse document contents.", "No general Office-document parser is registered in this management catalogue."],
    files: ["backend-new/src/modules/ai/services/universalInputIntake.js", "backend-new/src/modules/ai/services/universalInputIntake.test.js", "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js"],
    status: "PDF input is documented for Claude. DOC, DOCX and other office formats are not claimed as directly supported."
  },
  "Code & Development": {
    providers: ["Anthropic / Claude Haiku 5.5", "Google Gemini generation models", "Groq / GPT OSS 120B and 20B"],
    functionality: ["Code generation and explanation", "Code review and debugging assistance", "Structured code/config output", "Repository and archive analysis requires file/repository adapters"],
    utilities: ["Claude: code-generation and development task descriptors", "Gemini: model-specific code/generation task descriptors", "Groq: code-generation utility"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js", "backend-new/src/modules/ai/providers/groq/utility.js"],
    status: "Text-based coding utilities are present. Repository access, archive extraction and code execution are separate capabilities."
  }
,
  "Spreadsheets & Data": {
    providers: ["Anthropic / Claude Haiku 5.5 (structured data as text; PDF only for document input)", "Google Gemini: Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B/31B, Gemini 3 Flash", "Groq: GPT OSS 120B and 20B (text-based data tasks)"],
    functionality: ["Receive CSV/JSON and other structured values as metadata or text", "Extract, classify and transform supplied rows/records", "Validate schemas and identify data-quality issues", "XLS/XLSX/ODS parsing requires a spreadsheet processor"],
    utilities: ["Claude: structured_extract, data_transform, data_quality_review, sql_assistance", "Gemini: structured_extract, data_transform, text generation", "Groq: information-extraction"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js", "backend-new/src/modules/ai/services/universalInputIntake.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js", "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js"],
    status: "Text/JSON/CSV metadata intake and text-based reasoning exist. Spreadsheet workbook parsing, formula calculation and XLSX creation are not established by these utilities."
  },
  "Structured & Specialized": {
    providers: ["Anthropic / Claude Haiku 5.5 (structured text/JSON)", "Google Gemini Embedding 2 (embedding capability; supported modality must be checked per request)", "Google Gemini generation models", "Groq / GPT OSS text models"],
    functionality: ["Normalize JSON and structured text", "Extract entities and classify records", "Create text or multimodal embeddings using the configured embedding model", "Coordinates, sensor streams, graph and robotics payloads need domain-specific validation"],
    utilities: ["Claude: structured_extract and data_transform", "Gemini Embedding 2: text_embedding, multimodal_embedding, embedding_batch", "Gemini generation: structured_extract and data_transform"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js", "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"],
    setup: ["backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js", "backend-new/src/modules/ai/providers/anthropic/utility.js"],
    status: "Text/JSON and embedding utilities are registered. Domain-specific geospatial, sensor, graph and robotics execution must not be inferred from generic structured-data support."
  },
  "Web & External Data": {
    providers: ["No automatic web-fetch provider is registered by the Universal Input Intake service.", "Claude, Gemini and Groq can process caller-supplied text after a separate trusted fetch/connector supplies it."],
    functionality: ["Validate public HTTP/HTTPS URL metadata", "Reject local/private hosts and embedded URL credentials", "Strip URL fragments and normalize URL strings", "Fetch, crawl, authenticate or execute API calls only through a separately authorized connector/service"],
    utilities: ["Universal Input Intake: URL validation and normalization only", "Claude/Gemini/Groq text utilities can analyze supplied fetched content, not fetch it themselves."],
    files: ["backend-new/src/modules/ai/services/universalInputIntake.js", "backend-new/src/modules/ai/services/universalInputIntake.test.js"],
    setup: ["No URL-fetch or browser execution setup is registered in this intake service."],
    status: "URL metadata validation is implemented. The service does not fetch URLs, crawl websites, call arbitrary APIs or read cloud storage."
  },
  "Archives": {
    providers: ["No archive extraction provider or archive utility is registered in this catalogue."],
    functionality: ["Identify an archive reference and its metadata", "ZIP/TAR/GZ/7Z/RAR extraction and malware scanning require dedicated processors", "Files inside an archive must be individually validated before AI processing"],
    utilities: ["No archive-specific utility is registered."],
    files: ["backend-new/src/modules/ai/services/universalInputIntake.js", "backend-new/src/modules/ai/services/universalInputIntake.test.js"],
    setup: ["No archive parser/extractor setup file is registered."],
    status: "Metadata intake only. Archive extraction, inspection and repackaging are not implemented by the listed intake service."
  },
  "Presentations": {
    providers: ["Anthropic / Claude Haiku 5.5 can help draft slide text; it does not natively emit PPTX files.", "Google Gemini and Groq text models can draft presentation content."],
    functionality: ["Create slide outlines and speaker notes as text", "Summarize supplied slide text", "PPT/PPTX/ODP parsing, rendering and export require presentation-file processors"],
    utilities: ["Claude: presentation_outline, summarize, rewrite", "Gemini: outline, summarize, plan", "Groq: text-summarization"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js", "backend-new/src/modules/ai/providers/groq/utility.js"],
    status: "Text planning utilities exist. Presentation file parsing, slide rendering and PPTX/ODP creation are not verified."
  },
  "Visual & Analytical": {
    providers: ["Anthropic / Claude Haiku 5.5 can produce textual descriptions/specifications.", "Google Gemini generation models can produce textual analysis; image output is not registered here."],
    functionality: ["Describe a chart or diagram from supplied text/context", "Generate Mermaid/diagram source as text where requested", "Render charts, diagrams and dashboards through a separate visualization layer", "Image/chart generation is not implied by text response capability"],
    utilities: ["Claude: analyze, summarize, data_transform, presentation_outline", "Gemini: analyze, data_transform, explain"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js"],
    status: "Textual analysis and specifications are supported by task utilities. Rendering/export of charts, diagrams and dashboards needs a separate frontend or file-generation implementation."
  },
  "Actions & Execution": {
    providers: ["Groq, Gemini and Anthropic expose model request utilities; none of these task utility catalogues alone grants permission to execute arbitrary actions."],
    functionality: ["Build and validate provider requests", "Invoke only registered provider setup operations", "Return provider responses", "External API, database, file and workflow actions require separately authorized tools and execution services"],
    utilities: ["Claude: tool_selection utility plans tool choice; it does not itself authorize or execute arbitrary tools.", "Gemini: model-specific generation/TTS/embedding request utilities.", "Groq: executeGroqTaskUtility routes to registered setup methods."],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js", "backend-new/src/modules/ai/providers/groq/utility.js"],
    status: "Provider utility execution exists. General Aether task orchestration and arbitrary external action execution are separate and must not be represented as implemented here."
  }
};

const OUTPUT_TYPE_RESOURCES = {
  "Text & Language": {
    providers: ["Anthropic / Claude Haiku 5.5 (text response)", "Google Gemini generation models", "Groq / GPT OSS 120B and 20B"],
    functionality: ["Generate chat responses, summaries, translations, rewrites and reports", "Return structured text or JSON when requested", "Draft code, documentation and plans"],
    utilities: ["Claude: answer, summarize, translate, rewrite, email_draft, comprehensive_report and other task utilities", "Gemini: model-specific generation task utilities", "Groq: chat-response, text-summarization, information-extraction, code-generation and reasoned-analysis"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js", "backend-new/src/modules/ai/providers/groq/utility.js"],
    status: "Text output utilities are registered for configured models. Final delivery/rendering is handled outside the model utility."
  },
  "Structured Data": {
    providers: ["Anthropic / Claude Haiku 5.5 (structured JSON output)", "Google Gemini generation models", "Groq / GPT OSS text models (text-encoded structured output)"],
    functionality: ["Generate JSON and structured text", "Format extracted records to a requested schema", "Prepare CSV/YAML/XML/SQL as text; file export requires a serializer"],
    utilities: ["Claude: structured_extract, data_transform, sql_assistance", "Gemini: structured_extract, data_transform", "Groq: information-extraction"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js", "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js"],
    status: "Structured text/JSON generation is available through model utilities. CSV/XLSX/XML file writing and schema validation require format-specific serializers/validators."
  },
  "Spreadsheets": {
    providers: ["Anthropic, Gemini and Groq text models can draft tabular data as text; none is a spreadsheet-file exporter in this catalogue."],
    functionality: ["Generate CSV-like text or tabular records", "Explain formulas and analyze supplied data", "XLSX/ODS workbook creation, formatting and formula calculation require a spreadsheet writer."],
    utilities: ["Claude: data_transform, structured_extract, data_quality_review", "Gemini: data_transform, structured_extract", "Groq: information-extraction"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["Provider setup files generate text/model responses; no spreadsheet writer setup is registered."],
    status: "Tabular text generation only. XLSX/ODS file creation and workbook editing are not implemented by these model utilities."
  },
  "Images": {
    providers: ["No configured image-generation provider is registered in the current AI I/O utility catalogue."],
    functionality: ["Image generation, editing and variation require a dedicated image-generation adapter.", "Text models may return image descriptions or prompts as text, not image files."],
    utilities: ["No image-generation or image-editing utility is registered in the current Claude/Gemini/Groq task utility catalogues."],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["No image-generation model setup file is registered in this catalogue."],
    status: "Image output generation/editing is not implemented by the listed providers/utilities. Do not confuse image input understanding with image output generation."
  },
  "Audio": {
    providers: ["Google Gemini 3.1 Flash TTS", "Google Gemini 2.5 Flash TTS"],
    functionality: ["Convert text to speech audio using configured Gemini TTS model setup", "Prepare pronunciation-friendly spoken wording", "Audio translation output from Groq Whisper is text, not generated audio"],
    utilities: ["Gemini: text_to_speech and spoken_content on the two configured TTS models", "Groq Whisper: audio-transcription/audio-translation return text, not audio files"],
    files: ["backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js", "backend-new/src/shared/utilities/groqTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.test.js"],
    setup: ["backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js", "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js"],
    status: "Gemini TTS utilities are registered for two configured models. Other audio generation/music generation is not included."
  },
  "Video": {
    providers: ["No video-generation or video-editing model setup is registered in the current task utility catalogue."],
    functionality: ["Text-based video scripts/storyboards can be drafted by text models", "Video generation, editing, encoding and rendering require dedicated media tools."],
    utilities: ["No video-generation, video-editing or video-rendering utility is registered."],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"],
    setup: ["No video-generation setup is registered in the current utility files."],
    status: "Video file output is not implemented. Gemini model input modality metadata is not evidence of video generation output."
  },
  "Documents": {
    providers: ["Anthropic, Gemini and Groq text models can draft document content as text."],
    functionality: ["Generate document text/Markdown", "Create structured reports and procedures", "PDF/DOCX/RTF/ODT file export requires a document renderer/writer."],
    utilities: ["Claude: comprehensive_report, write_sop, create_proposal, document_review", "Gemini: summarize, explain, plan", "Groq: text-summarization"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["Provider setup files return model responses; no document export adapter is registered in these utility files."],
    status: "Document content generation as text is available. PDF/DOCX file creation and layout rendering are not verified here."
  },
  "Presentations": {
    providers: ["Anthropic / Claude Haiku 5.5", "Google Gemini generation models", "Groq text models"],
    functionality: ["Create slide outlines, titles, bullet content and speaker notes", "PPTX/ODP file generation and slide rendering require a presentation writer."],
    utilities: ["Claude: presentation_outline, comprehensive_report, summarize", "Gemini: outline, plan, summarize", "Groq: text-summarization"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["Provider setup files produce text responses; no PPTX/ODP writer is registered here."],
    status: "Slide content planning only. Downloadable presentation file generation is not implemented by these utilities."
  },
  "Development": {
    providers: ["Anthropic / Claude Haiku 5.5", "Google Gemini generation models", "Groq / GPT OSS 120B and 20B"],
    functionality: ["Generate source code and scripts as text", "Generate configuration snippets and API examples", "Build actual project files, run code and package software only through separate developer tools."],
    utilities: ["Claude: code_generate, code_review, debug, generate_test_cases, systematic_code_change", "Gemini: code_generate, code_review, debug, generate_test_cases", "Groq: code-generation"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/groqTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/anthropic/utility.js", "backend-new/src/modules/ai/providers/google-gemini/utility.js", "backend-new/src/modules/ai/providers/groq/utility.js"],
    status: "Code text generation utilities exist. File writing, repository modification and command execution are not provided by these utility catalogues alone."
  },
  "Visual & Analytical": {
    providers: ["Anthropic / Claude Haiku 5.5 and Google Gemini generation models can produce diagram/chart specifications as text."],
    functionality: ["Generate Mermaid flowchart/diagram source and chart specifications", "Render visual assets through a separate renderer", "Create dashboard or chart images only through a dedicated visualization/image pipeline."],
    utilities: ["Claude: workflow_design, analyze, presentation_outline", "Gemini: workflow_design, analyze, explain"],
    files: ["backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"],
    setup: ["Model provider setup files return text; rendering is not part of these model setups."],
    status: "Textual diagram/chart specifications only. Visual rendering/export needs a separate renderer."
  },
  "Actions & Execution": {
    providers: ["Anthropic, Gemini and Groq provider utilities can execute only their registered model operations."],
    functionality: ["Return provider generation, moderation, transcription, translation, TTS or embedding results", "External API/database/file/workflow actions require separately authorized action tools."],
    utilities: ["Groq: executeGroqTaskUtility invokes a registered setup operation", "Gemini: createGoogleGeminiTaskUtilityService(...).execute(request) invokes a capability-specific setup method", "Claude: provider request utility sends Anthropic API requests"],
    files: ["backend-new/src/shared/utilities/groqTaskUtilities.js", "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"],
    setup: ["backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js", "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js", "backend-new/src/modules/ai/providers/anthropic/utility.js"],
    status: "Provider model execution is implemented. General Aether task/action orchestration is not established by these utilities alone."
  }
};

function getTypeResources(category, name, direction) {
  const base = (direction === "output" ? OUTPUT_TYPE_RESOURCES[category] : null) || TYPE_RESOURCES[category] || {
    providers: ["No provider/model mapping registered for this exact type."],
    functionality: direction === "input"
      ? ["Receive this type only after a compatible parser, adapter or provider input contract is available."]
      : ["Create this output only after a compatible generator, renderer or export adapter is available."],
    utilities: ["No type-specific utility is currently registered in this catalogue."],
    files: ["backend-new/src/modules/ai/services/universalInputIntake.js", "backend-new/src/modules/ai/services/universalInputIntake.test.js"],
    setup: ["No type-specific setup file is registered."],
    status: "Catalogue entry only. Actual processing support is not verified."
  };
  return { ...base, name, category, direction };
}

const CLAUDE_UTILITY_RECORDS = [
["answer","communication","micro","Answer accurately and directly; state uncertainty when needed."],
["explain","communication","micro","Explain clearly at the requested level with useful examples."],
["summarize","analysis","small","Summarize supplied content while preserving important facts and conclusions."],
["analyze","analysis","medium","Analyze systematically; separate evidence, inference, risks and conclusions."],
["compare","analysis","small","Compare items using relevant criteria and state similarities and differences."],
["extract","extraction","small","Extract requested facts faithfully; do not infer missing values."],
["classify","classification","small","Classify content using requested labels and flag ambiguity."],
["translate","language","micro","Translate faithfully while preserving meaning, tone, names, numbers and formatting."],
["rewrite","writing","micro","Rewrite for the requested audience, tone and purpose without changing meaning."],
["proofread","writing","micro","Correct grammar, spelling, punctuation and clarity while preserving meaning."],
["brainstorm","ideation","small","Generate diverse relevant ideas, avoid duplicates and briefly explain each."],
["plan","planning","medium","Create actionable steps, dependencies, risks and completion criteria."],
["reason","reasoning","medium","Solve carefully and present key reasoning and a verifiable conclusion without hidden chain-of-thought."],
["code_generate","software","medium","Produce maintainable code following stated language, environment and constraints."],
["code_review","software","medium","Review correctness, security, maintainability and performance; prioritize actionable findings."],
["debug","software","medium","Diagnose failures from supplied evidence and provide a minimal fix."],
["image_understanding","multimodal","small","Analyze supplied images; distinguish visible evidence from uncertain interpretation."],
["pdf_analysis","documents","small","Analyze supplied PDF text, tables, charts and page visuals; cite page numbers when useful."],
["structured_extract","data","small","Extract requested information into the exact supplied JSON schema."],
["data_transform","data","small","Transform supplied data while preserving values and reporting lossy changes."],
["tool_selection","tools","small","Choose only supplied appropriate tools; otherwise answer directly."],
["shorten","writing","micro","Shorten supplied text while preserving essential meaning."],
["expand","writing","micro","Expand supplied points into clear prose without inventing facts."],
["change_tone","writing","micro","Adjust tone while preserving meaning and facts."],
["format_text","writing","micro","Format supplied content into a requested readable structure."],
["generate_title","writing","micro","Create concise relevant titles for supplied content."],
["extract_keywords","extraction","micro","Extract relevant keywords and phrases from supplied content."],
["detect_sentiment","classification","micro","Identify expressed sentiment and cite textual signals."],
["detect_intent","classification","micro","Identify likely communicative intent and flag ambiguity."],
["outline","planning","small","Create a logical outline with sections and hierarchy."],
["key_points","extraction","small","Identify central points, supporting details and caveats."],
["faq_generate","writing","small","Create useful source-grounded questions and answers."],
["email_draft","writing","small","Draft an email using supplied purpose, facts and tone."],
["meeting_notes","productivity","small","Turn supplied notes into topics, decisions and action items."],
["action_items","extraction","small","Extract actions, owners and deadlines only when stated."],
["generate_test_cases","software","medium","Create positive, negative, boundary and regression test cases."],
["requirements_analysis","analysis","medium","Derive functional and non-functional requirements and acceptance criteria."],
["write_sop","documentation","medium","Create repeatable procedures with prerequisites, steps and exceptions."],
["create_proposal","writing","medium","Prepare a structured proposal grounded in supplied facts and goals."],
["decision_matrix","decision","medium","Compare options against explicit criteria, weights and evidence."],
["risk_assessment","risk","medium","Identify risks, likelihood, impact, mitigations and uncertainty."],
["research_synthesis","research","medium","Synthesize supplied sources only; identify evidence gaps without claiming to browse."],
["document_review","documents","medium","Review supplied documents for completeness, consistency and clarity."],
["sql_assistance","data","medium","Draft or review SQL using supplied schema; do not claim execution."],
["data_quality_review","data","medium","Identify missing, inconsistent, duplicate or invalid supplied data."],
["presentation_outline","communication","medium","Create slide-by-slide narrative, key messages and evidence suggestions."],
["learning_plan","learning","medium","Create staged learning objectives, practice and checkpoints."],
["long_document_synthesis","documents","large","Synthesize supplied document content while retaining source distinctions and conflicts."],
["project_plan","planning","large","Build scope, phases, deliverables, dependencies, milestones, risks and acceptance criteria."],
["technical_architecture","software","large","Propose components, boundaries, data flows, interfaces, security and trade-offs from supplied constraints."],
["business_strategy","strategy","large","Develop strategic options, priorities, risks and measures from supplied context."],
["comprehensive_report","writing","large","Produce executive summary, evidence, analysis, options and limitations."],
["workflow_design","workflow","large","Design actors, stages, inputs, outputs, decisions, exceptions and completion conditions."],
["migration_plan","software","large","Create safe sequencing, compatibility, rollback and validation plans."],
["systematic_code_change","software","large","Break broad code changes into scoped implementation and verification steps."],
["knowledge_synthesis","knowledge","large","Combine supplied inputs into a structured brief preserving provenance and uncertainty."],
["goal_roadmap","planning","large","Translate broad goals into outcomes, milestones and measurable checkpoints."],
["task_decomposition","orchestration","complex","Break complex objectives into ordered subtasks with dependencies and completion criteria."],
["multi_step_solution","reasoning","complex","Develop staged solutions with decisions, alternatives, risks and validation gates."],
["root_cause_analysis","analysis","complex","Analyze supplied evidence, test competing hypotheses and propose corrective actions."],
["complex_decision_analysis","decision","complex","Structure high-impact decisions around constraints, trade-offs and uncertainty."],
["program_roadmap","planning","complex","Create multi-workstream roadmaps with governance, dependencies and checkpoints."],
["multi_source_consistency","analysis","complex","Find contradictions, duplicated claims and gaps across supplied sources."],
["tool_orchestration_plan","tools","complex","Sequence only supplied tools with validated inputs, outputs and recovery paths."],
["solution_architecture_review","software","complex","Evaluate architecture against requirements, security and quality attributes."],
["execution_blueprint","orchestration","complex","Create end-to-end work breakdown, prerequisites, roles, quality gates and acceptance criteria."],
];
const GEMINI_UTILITY_RECORDS = [
["answer","communication","micro","Answer directly and accurately; distinguish known facts from uncertainty.","generation"],
["explain","communication","micro","Explain the supplied topic at the requested level with useful examples.","generation"],
["summarize","analysis","small","Summarize supplied content while preserving key facts and caveats.","generation"],
["analyze","analysis","medium","Analyze supplied information; separate evidence, assumptions, risks and conclusions.","generation"],
["compare","analysis","small","Compare the supplied options against relevant criteria.","generation"],
["extract","extraction","small","Extract requested facts without inventing missing values.","generation"],
["classify","classification","small","Classify the supplied content using the requested labels and explain ambiguity.","generation"],
["translate","language","micro","Translate faithfully while preserving meaning, names, numbers and tone.","generation"],
["rewrite","writing","micro","Rewrite for the requested audience and tone without changing the facts.","generation"],
["proofread","writing","micro","Correct language and clarity while preserving the author's meaning.","generation"],
["brainstorm","ideation","small","Generate diverse, relevant ideas and avoid duplicates.","generation"],
["outline","planning","small","Create a logical outline with clear hierarchy.","generation"],
["plan","planning","medium","Create actionable steps, dependencies, risks and completion criteria.","generation"],
["reason","reasoning","medium","Solve the supplied problem and present a concise, verifiable rationale.","generation"],
["code_generate","software","medium","Generate maintainable code for the specified language, runtime and constraints.","generation"],
["code_review","software","medium","Review supplied code for correctness, security, maintainability and performance.","generation"],
["debug","software","medium","Diagnose the supplied failure from evidence and propose a minimal fix.","generation"],
["structured_extract","data","small","Return the requested information in the supplied JSON structure.","generation"],
["data_transform","data","small","Transform supplied data while preserving values and identifying lossy changes.","generation"],
["generate_test_cases","software","medium","Create positive, negative, boundary and regression test cases.","generation"],
["requirements_analysis","analysis","medium","Derive requirements and acceptance criteria from supplied context.","generation"],
["risk_assessment","risk","medium","Identify risks, likelihood, impact, mitigations and unknowns.","generation"],
["project_plan","planning","large","Create scope, phases, deliverables, dependencies, milestones and acceptance criteria.","generation"],
["technical_architecture","software","large","Propose components, boundaries, data flows, interfaces, security and trade-offs.","generation"],
["workflow_design","workflow","large","Define actors, stages, inputs, outputs, decisions, exceptions and completion criteria.","generation"],
["task_decomposition","orchestration","complex","Break the objective into ordered subtasks with dependencies and completion criteria.","generation"],
["root_cause_analysis","analysis","complex","Evaluate competing hypotheses against supplied evidence and propose corrective actions.","generation"],
["execution_blueprint","orchestration","complex","Create an end-to-end work breakdown with prerequisites, roles, quality gates and acceptance criteria.","generation"],
["scene_understanding","robotics","small","Describe relevant objects, spatial relationships and visible state from supplied scene input.","robotics"],
["spatial_reasoning","robotics","medium","Reason about positions, distances, orientations and spatial constraints using only supplied evidence.","robotics"],
["robotics_task_plan","robotics","large","Produce a high-level task plan with preconditions, ordered actions, safety checks and completion criteria. Do not claim physical execution.","robotics"],
["embodied_instruction_analysis","robotics","medium","Convert natural-language instructions into explicit goals, constraints and unresolved ambiguities.","robotics"],
["text_to_speech","audio","small","Convert supplied text into speech audio using the configured model's speech generation capability.","text-to-speech"],
["spoken_content","audio","micro","Prepare clean spoken wording with pronunciation-friendly punctuation while preserving meaning.","text-to-speech"],
["text_embedding","embeddings","small","Create an embedding for supplied text for semantic similarity or retrieval.","embeddings"],
["multimodal_embedding","embeddings","medium","Create an embedding from supported content supplied to the model setup; do not assume unsupported file formats.","embeddings"],
["embedding_batch","embeddings","medium","Prepare a validated collection of independent inputs for embedding and preserve input order.","embeddings"],
];
const GEMINI_MODEL_GROUPS = {
  generation:[
    ["Gemini 3.6 Flash","gemini-3-6-flash","gemini-3.6-flash"],
    ["Gemini 3.1 Flash Lite","gemini-3-1-flash-lite","gemini-3.1-flash-lite"],
    ["Gemma 4 26B","gemma-4-26b","gemma-4-26b-a4b-it"],
    ["Gemma 4 31B","gemma-4-31b","gemma-4-31b-it"],
    ["Gemini 3 Flash","gemini-3-flash","gemini-3-flash-preview"],
  ],
  robotics:[["Gemini Robotics ER 2 Preview","gemini-robotics-er-2-preview","gemini-robotics-er-2-preview"]],
  "text-to-speech":[["Gemini 3.1 Flash TTS","gemini-3-1-flash-tts","gemini-3.1-flash-tts-preview"],["Gemini 2.5 Flash TTS","gemini-2-5-flash-tts","gemini-2.5-flash-preview-tts"]],
  embeddings:[["Gemini Embedding 2","gemini-embedding-2","gemini-embedding-2"]],
};
const GROQ_MODEL_TASKS = [
["chat-response","communication","small",["gpt-oss-120b","gpt-oss-20b"],"generateContent"],
["text-summarization","understanding","small",["gpt-oss-120b","gpt-oss-20b"],"generateContent"],
["information-extraction","data","medium",["gpt-oss-120b","gpt-oss-20b"],"generateContent"],
["code-generation","development","medium",["gpt-oss-120b","gpt-oss-20b"],"generateContent"],
["reasoned-analysis","reasoning","large",["gpt-oss-120b","gpt-oss-20b"],"generateContent"],
["safety-review","safety","small",["gpt-oss-safeguard-20b"],"moderateContent"],
["policy-classification","classification","small",["gpt-oss-safeguard-20b"],"moderateContent"],
["prompt-injection-review","security","small",["llama-prompt-guard-2-22m","llama-prompt-guard-2-86m"],"moderateContent"],
["untrusted-input-screening","security","small",["llama-prompt-guard-2-22m","llama-prompt-guard-2-86m"],"moderateContent"],
["audio-transcription","audio","medium",["whisper-large-v3","whisper-large-v3-turbo"],"transcribeAudio"],
["audio-translation","audio","medium",["whisper-large-v3"],"translateAudio"],
];
const GROQ_UTILITY_DESCRIPTIONS = {"chat-response":"Generate a direct response to the supplied conversation.","text-summarization":"Summarize the supplied text while preserving its key facts.","information-extraction":"Extract the requested information and follow the requested output structure.","code-generation":"Generate code for the stated requirements and explain important assumptions.","reasoned-analysis":"Analyze the problem step by step and provide a concise conclusion with supporting points.","safety-review":"Review the supplied content for safety concerns and explain the relevant concern without rewriting the content.","policy-classification":"Classify the supplied content against the provided policy and return the model's textual assessment.","prompt-injection-review":"Assess whether the supplied text attempts to override instructions, reveal secrets, or redirect the system from its authorized task.","untrusted-input-screening":"Screen the supplied untrusted input for instruction-manipulation attempts and explain the model's assessment.","audio-transcription":"Convert supplied audio into text using the configured Groq transcription setup.","audio-translation":"Translate supplied audio speech into English text using the configured Groq translation setup."};
const GROQ_MODEL_API_IDS = {"gpt-oss-120b":"openai/gpt-oss-120b","gpt-oss-20b":"openai/gpt-oss-20b","gpt-oss-safeguard-20b":"openai/gpt-oss-safeguard-20b","llama-prompt-guard-2-22m":"meta-llama/llama-prompt-guard-2-22m","llama-prompt-guard-2-86m":"meta-llama/llama-prompt-guard-2-86m","whisper-large-v3":"whisper-large-v3","whisper-large-v3-turbo":"whisper-large-v3-turbo"};
const GROQ_MODEL_NAMES = {"gpt-oss-120b":"GPT OSS 120B","gpt-oss-20b":"GPT OSS 20B","gpt-oss-safeguard-20b":"GPT OSS Safeguard 20B","llama-prompt-guard-2-22m":"Llama Prompt Guard 2 22M","llama-prompt-guard-2-86m":"Llama Prompt Guard 2 86M","whisper-large-v3":"Whisper Large V3","whisper-large-v3-turbo":"Whisper Large V3 Turbo"};
const TYPE_UTILITY_CATEGORIES = {
  "Text & Language":["communication","understanding","analysis","extraction","classification","language","writing","ideation","planning","reasoning","productivity","risk","research","knowledge","safety","security"],
  Images:["multimodal","robotics"],
  Audio:["audio"],
  Video:["robotics"],
  Documents:["documents","extraction","analysis"],
  "Spreadsheets & Data":["data"],
  Presentations:["communication","writing","planning"],
  "Code & Development":["software","development"],
  "Web & External Data":["research","extraction","analysis"],
  Archives:[],
  "Structured & Specialized":["data","embeddings","robotics"],
  "Structured Data":["data"],
  Spreadsheets:["data"],
  Development:["software","development"],
  "Visual & Analytical":["analysis","workflow","robotics"],
  "Actions & Execution":["tools","orchestration","workflow"],
};
function getRegisteredUtilities(category, direction) {
  const allowed = TYPE_UTILITY_CATEGORIES[category] || [];
  const records = [
    ...CLAUDE_UTILITY_RECORDS.filter(([, taskCategory]) => allowed.includes(taskCategory)).map(([id, taskCategory, level, description]) => ({
      provider:"Anthropic", model:"Claude Haiku 5.5", id, category:taskCategory, level, description, method:"modelSetup.generate",
      file:"backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", test:"backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js", setupFile:"backend-new/src/modules/ai/providers/anthropic/utility.js",
    })),
    ...GEMINI_UTILITY_RECORDS.filter(([, taskCategory]) => allowed.includes(taskCategory)).flatMap(([id, taskCategory, level, description, capability]) => GEMINI_MODEL_GROUPS[capability].map(([modelName, modelKey, apiModelId]) => ({
      provider:"Google Gemini", model:modelName, modelKey, apiModelId, id, category:taskCategory, level, description, capability,
      method:capability === "generation" || capability === "robotics" ? "modelSetup.generateContent" : capability === "text-to-speech" ? "modelSetup.generateSpeech" : "modelSetup.embedContent",
      file:"backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", test:"backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js", setupFile:"backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
    }))),
    ...GROQ_MODEL_TASKS.filter(([, taskCategory]) => allowed.includes(taskCategory)).flatMap(([id, taskCategory, level, models, method]) => models.map((modelKey) => ({
      provider:"Groq", model:GROQ_MODEL_NAMES[modelKey], modelKey, apiModelId:GROQ_MODEL_API_IDS[modelKey], id:`groq:${modelKey}:${id}`, category:taskCategory, level, description:GROQ_UTILITY_DESCRIPTIONS[id], method:`setup.${method}`,
      file:"backend-new/src/shared/utilities/groqTaskUtilities.js", test:"backend-new/src/shared/utilities/groqTaskUtilities.test.js", setupFile:`backend-new/src/modules/ai/providers/groq/models/${modelKey}/setup.js`,
    }))),
  ];
  return records.filter((utility) => {
    if (category === "Audio" && direction === "input") return utility.id === "audio-transcription" || utility.id === "audio-translation" || utility.id.endsWith(":audio-transcription") || utility.id.endsWith(":audio-translation");
    if (category === "Audio" && direction === "output") return utility.id === "text_to_speech" || utility.id === "spoken_content";
    if (direction === "output" && category === "Images") return false;
    if (direction === "output" && category === "Video") return false;
    return true;
  });
}

function getUtilityContract(utility) {
  if (utility.provider === "Anthropic") return {
    input: [
      "input: string (required unless contentBlocks are supplied)",
      "contentBlocks?: non-empty array of text, supported base64 image (JPEG/PNG/GIF/WEBP), or base64 PDF blocks",
      "context?: array of user/assistant messages",
      "outputSchema?: JSON Schema object; tools?: array; toolChoice?: provider tool choice",
      "maxTokens?: integer 1–128000 (default 4096); effort?: low | medium | high | max (default medium); system?: string",
    ],
    output: ["taskId", "text", "parsed (JSON only when schema parsing succeeds at end_turn)", "content", "stopReason", "usage", "interactionId"],
    validation: ["Unknown task IDs rejected", "Context roles restricted to user/assistant", "Content blocks restricted to text, supported base64 images and base64 PDF", "maxTokens and effort validated before provider call"],
    caveat: "Utility builds a Messages API request and calls modelSetup.generate; it does not parse arbitrary office files, fetch URLs, or directly accept audio/video.",
  };
  if (utility.provider === "Google Gemini") {
    if (utility.capability === "text-to-speech") return {
      input: ["input: non-empty text string (required)", "voiceName?: configured voice name", "contents is not accepted for TTS utilities"],
      output: ["modelKey", "taskId", "capability", "response", "text (when supplied by setup response)", "candidates", "embeddings (null for TTS)"],
      validation: ["Input must be a non-empty string", "contents parameter is rejected for TTS"],
      caveat: "Executes modelSetup.generateSpeech; audio bytes/format are determined by the configured setup response.",
    };
    if (utility.capability === "embeddings") return {
      input: ["Either input: non-empty string OR contents: non-empty content array (not both)", "taskType?: embedding task type", "outputDimensionality?: requested embedding dimension"],
      output: ["modelKey", "taskId", "capability", "response", "embeddings (response.embeddings or response.embedding)"],
      validation: ["Exactly one of input or contents", "String input cannot be empty", "Contents array cannot be empty"],
      caveat: "Executes modelSetup.embedContent; accepted multimodal parts depend on the model setup and upstream API.",
    };
    return {
      input: ["Either input: non-empty string OR contents: non-empty Gemini contents array (not both)", "generationConfig?: object"],
      output: ["modelKey", "taskId", "capability", "response", "text", "candidates"],
      validation: ["Exactly one of input or contents", "Input string and contents array cannot be empty", "generationConfig must be an object"],
      caveat: "Executes modelSetup.generateContent. This utility passes supplied content parts through; it does not fetch URLs or parse local files.",
    };
  }
  if (utility.provider === "Groq") {
    if (utility.method.includes("transcribeAudio") || utility.method.includes("translateAudio")) return {
      input: ["input.file: caller-supplied audio file or stream (required)", "options?: provider operation options"],
      output: ["Raw result returned by setup.transcribeAudio or setup.translateAudio"],
      validation: ["Model key and task ID must be registered", "Audio file/stream is required", "Translation only allowed for Whisper Large V3"],
      caveat: "Audio bytes are supplied by the caller; this utility does not read, parse, store, or fetch audio itself.",
    };
    return {
      input: ["Provide either input.text: non-empty string OR input.messages: non-empty message array", "options?: provider operation options"],
      output: ["Raw result returned by setup.generateContent or setup.moderateContent"],
      validation: ["Input must be an object", "Non-empty text or messages required", "Model and task combination must be registered"],
      caveat: "The utility prepends its task instruction as a system message and delegates execution to the configured model setup.",
    };
  }
  return { input: ["See provider utility implementation."], output: ["Provider-specific response."], validation: ["Provider-specific validation."], caveat: "Inspect implementation before use." };
}

function getUtilityExamples(utility) {
  if (utility.provider === "Anthropic") return {
    input: { taskId: utility.id, input: utility.id === "structured_extract" ? "Extract the title from: Aether — Human capability development." : "Summarize this short project update: Aether is adding reusable AI task utilities." },
    output: utility.id === "structured_extract"
      ? { taskId: utility.id, text: JSON.stringify({ title: "Aether" }), parsed: { title: "Aether" }, stopReason: "end_turn", usage: { input_tokens: 12, output_tokens: 8 } }
      : { taskId: utility.id, text: "Aether is adding reusable AI task utilities.", parsed: null, stopReason: "end_turn", usage: { input_tokens: 12, output_tokens: 8 } },
    note: "Illustrative normalized result. The structured_extract response shape is covered by the utility test fixture; other text is an example, not a live provider response.",
  };
  if (utility.provider === "Google Gemini") {
    if (utility.capability === "text-to-speech") return {
      input: { modelKey: utility.modelKey, taskId: utility.id, input: "Welcome to Aether.", voiceName: "Kore" },
      output: { modelKey: utility.modelKey, taskId: utility.id, capability: "text-to-speech", response: { candidates: [] }, text: "", candidates: [], embeddings: null },
      note: "The wrapper shape follows the utility service. Audio payload details depend on the configured model setup and are not fabricated here.",
    };
    if (utility.capability === "embeddings") return {
      input: { modelKey: utility.modelKey, taskId: utility.id, input: "Aether supports human learning." },
      output: { modelKey: utility.modelKey, taskId: utility.id, capability: "embeddings", response: { embeddings: [{ values: [0.1, 0.2] }] }, embeddings: [{ values: [0.1, 0.2] }] },
      note: "Illustrative wrapper and shortened vector. Actual embedding dimensions and values come from the configured model response.",
    };
    return {
      input: { modelKey: utility.modelKey, taskId: utility.id, input: "Summarize this project update: Aether is adding reusable AI task utilities." },
      output: { modelKey: utility.modelKey, taskId: utility.id, capability: utility.capability, response: { text: "Aether is adding reusable AI task utilities." }, text: "Aether is adding reusable AI task utilities.", candidates: [], embeddings: null },
      note: "Illustrative response wrapper based on the service return shape; provider response content varies by request.",
    };
  }
  if (utility.provider === "Groq") {
    if (utility.id.includes("audio-")) return {
      input: { modelKey: utility.modelKey, taskId: utility.id, input: { file: { name: "voice-sample.wav", note: "caller-supplied file/stream" } } },
      output: "Raw result returned by the configured transcribeAudio / translateAudio setup. Exact response fields depend on that setup.",
      note: "The sample file object only illustrates the required input.file reference; the utility does not read, fetch, parse or store audio bytes.",
    };
    return {
      input: { modelKey: utility.modelKey, taskId: utility.id, input: { text: "Review this supplied text for the requested task." } },
      output: "Raw result returned by the configured generateContent / moderateContent setup. Exact response fields depend on that setup.",
      note: "The input contract and operation routing follow the Groq utility builder; output is delegated unchanged to the configured setup.",
    };
  }
  return {
    input: { taskId: utility.id, input: "Example input supplied by the caller." },
    output: "Provider-specific result; inspect the implementation before relying on a response schema.",
    note: "No verified example fixture is registered for this utility.",
  };
}


function TypeResourceSelection({ selectedType, direction, selection, onSelectionChange }) {
  const getRecords = (id) => AETHER_MANAGEMENTS.find((item) => item.id === id)?.records || [];
  const providers = getRecords("provider");
  const models = getRecords("model");
  const functionalities = getRecords("functionality");
  const registered = getRegisteredUtilities(selectedType.category, direction);
  const relevantModelNames = [...new Set(registered.map((item) => item.model))];
  const terms = (selectedType.category + " " + selectedType.name + " " + getTypeResources(selectedType.category, selectedType.name, direction).functionality.join(" ")).toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
  const relevantFunctionalities = functionalities.filter((item) => {
    const searchable = (item.name + " " + item.category + " " + (item.uses || "") + " " + item.description).toLowerCase();
    return terms.some((term) => searchable.includes(term));
  });
  const relatedModelSet = new Set(relevantModelNames);
  const relatedFunctionalitySet = new Set(relevantFunctionalities.map((item) => item.id));
  const initialChoices = {
    models: Object.fromEntries(models.map((item, index) => [item.name, { status: (relatedModelSet.has(item.name) && !models.slice(0, index).some((prior) => relatedModelSet.has(prior.name))) || (!relatedModelSet.size && index === 0) ? "DEFAULT" : "UNSELECTED", priority: 2 }])),
    functionalities: Object.fromEntries(functionalities.map((item, index) => [item.id, { status: (relatedFunctionalitySet.has(item.id) && !functionalities.slice(0, index).some((prior) => relatedFunctionalitySet.has(prior.id))) || (!relatedFunctionalitySet.size && index === 0) ? "DEFAULT" : "UNSELECTED", priority: 2 }])),
  };
  const choices = selection || initialChoices;
  const update = (group, id, status, priority) => {
    const next = { ...choices[group] };
    if (status === "DEFAULT") Object.keys(next).forEach((key) => {
      next[key] = { ...next[key], status: key === id ? "DEFAULT" : next[key].status === "DEFAULT" ? "UNSELECTED" : next[key].status };
    });
    next[id] = { ...next[id], ...(status ? { status } : {}), ...(priority ? { priority: Math.max(2, Number(priority) || 2) } : {}) };
    onSelectionChange({ ...choices, [group]: next });
  };
  const controls = (group, id, label) => {
    const value = choices[group]?.[id];
    if (!value) return <span className="text-[10px] text-muted-foreground">View only</span>;
    return <div className="flex items-center gap-1.5">
      <select aria-label={label + " selection " + id} value={value.status} onChange={(event) => update(group, id, event.target.value)} className="rounded border border-border bg-background px-2 py-1 text-[11px]">
        <option value="DEFAULT">Default</option><option value="PRIORITY">Priority</option><option value="UNSELECTED">Unselected</option>
      </select>
      {value.status === "PRIORITY" && <input type="number" min="2" aria-label={"Priority " + id} value={value.priority} onChange={(event) => update(group, id, null, event.target.value)} className="w-14 rounded border border-border bg-background px-2 py-1 text-[11px]" />}
    </div>;
  };
  return <section className="rounded-xl border border-primary/20 bg-muted/10 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Model & Functionality Selection</h3><span className="text-[10px] text-muted-foreground">Related: {relevantModelNames.length} models · {relevantFunctionalities.length} functionalities</span></div>
    <p className="mt-1 text-[11px] text-muted-foreground">Selection is maintained independently for each input/output type while switching between types. Related catalogue matches appear first; all other catalogue models and functionalities remain available separately. Unverified selections do not prove compatibility, and these temporary selections do not change live execution.</p>
    <details className="mt-3 rounded-lg border border-border bg-background p-3" open>
      <summary className="cursor-pointer text-xs font-semibold">Models ({models.length} catalogue records)</summary>
      <div className="mt-2 space-y-2">
        {providers.map((provider) => {
          const providerModels = models.filter((model) => model.providerId === provider.id || model.provider === provider.name || (model.providers || []).includes(provider.name) || (model.related || "").includes(provider.name) || (model.description || "").includes("Provider: " + provider.name));
          const related = providerModels.filter((model) => relevantModelNames.includes(model.name));
          const others = providerModels.filter((model) => !relevantModelNames.includes(model.name));
          if (!providerModels.length) return null;
          return <div key={provider.id} className="rounded-md border border-border/70 p-2">
            <p className="text-xs font-medium">{provider.name}</p>
            {related.length > 0 && <><p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-primary">Related to this type</p><div className="divide-y divide-border/60">{related.map((model) => <div key={model.id} className="flex flex-wrap items-center gap-2 py-2"><span className="min-w-0 flex-1 text-xs">{model.name}</span>{controls("models", model.name, "Model")}</div>)}</div></>}
            {others.length > 0 && <details className="mt-2 rounded border border-border/60 p-2"><summary className="cursor-pointer text-[10px] font-medium text-muted-foreground">Other available models ({others.length})</summary><div className="mt-1 divide-y divide-border/60">{others.map((model) => <div key={model.id} className="flex flex-wrap items-center gap-2 py-2"><span className="min-w-0 flex-1 text-xs">{model.name}</span>{controls("models", model.name, "Model")}</div>)}</div></details>}
          </div>;
        })}
        {models.filter((model) => !providers.some((provider) => model.providerId === provider.id || model.provider === provider.name || (model.providers || []).includes(provider.name) || (model.related || "").includes(provider.name) || (model.description || "").includes("Provider: " + provider.name))).map((model) => <div key={model.id} className="flex items-center gap-2 text-xs"><span className="min-w-0 flex-1">{model.name}</span>{controls("models", model.name, "Model")}</div>)}
      </div>
    </details>
    <details className="mt-2 rounded-lg border border-border bg-background p-3">
      <summary className="cursor-pointer text-xs font-semibold">Functionalities ({functionalities.length} catalogue records)</summary>
      <div className="mt-2">
        {relevantFunctionalities.length > 0 && <><p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Related to this type</p><div className="divide-y divide-border/60">{relevantFunctionalities.map((item) => <div key={item.id} className="py-2"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 text-xs font-medium">{item.name}</span>{controls("functionalities", item.id, "Functionality")}</div><p className="mt-1 text-[10px] text-muted-foreground">{item.category} · {item.description}</p></div>)}</div></>}
        {functionalities.some((item) => !relatedFunctionalitySet.has(item.id)) && <details className="mt-2 rounded border border-border/60 p-2"><summary className="cursor-pointer text-[10px] font-medium text-muted-foreground">Other available functionalities ({functionalities.filter((item) => !relatedFunctionalitySet.has(item.id)).length})</summary><div className="mt-1 divide-y divide-border/60">{functionalities.filter((item) => !relatedFunctionalitySet.has(item.id)).map((item) => <div key={item.id} className="py-2"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 text-xs font-medium">{item.name}</span>{controls("functionalities", item.id, "Functionality")}</div><p className="mt-1 text-[10px] text-muted-foreground">{item.category} · {item.description}</p></div>)}</div></details>}
      </div>
    </details>
  </section>;
}
function FormatCatalogue({ query }) {
  const filterGroups = (groups) => groups.map((group) => ({
    ...group,
    names: group.names.filter((name) => (group.category + " " + name).toLowerCase().includes(query.toLowerCase())),
  })).filter((group) => group.names.length);
  const inputs = filterGroups(INPUT_GROUPS);
  const outputs = filterGroups(OUTPUT_GROUPS);
  const count = (groups) => groups.reduce((sum, group) => sum + group.names.length, 0);
  const renderGroups = (groups, direction) => <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
    {groups.map((group) => <section key={direction + group.category} className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{group.category}</h3><span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{group.names.length}</span></div>
      <div className="mt-3 flex flex-wrap gap-2">{group.names.map((name) => <span key={name} className="rounded-md border border-border bg-muted/30 px-2 py-1 text-xs">{name}</span>)}</div>
    </section>)}
    {!groups.length && <p className="text-sm text-muted-foreground">No matching formats.</p>}
  </div>;
  return <div className="space-y-6">
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Input Format Catalogue</h2><p className="mt-1 text-xs text-muted-foreground">All defined formats accepted as input types in this catalogue.</p></div><span className="text-sm font-semibold tabular-nums">{count(inputs)} formats · {inputs.length} categories</span></div>
      <div className="mt-4">{renderGroups(inputs, "input")}</div>
    </section>
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Output Format Catalogue</h2><p className="mt-1 text-xs text-muted-foreground">All defined formats and result types produced as output in this catalogue.</p></div><span className="text-sm font-semibold tabular-nums">{count(outputs)} formats · {outputs.length} categories</span></div>
      <div className="mt-4">{renderGroups(outputs, "output")}</div>
    </section>
    <p className="text-xs text-muted-foreground">Catalogue listing does not imply every format is currently parsed, generated or supported by every configured model. Open Input Types or Output Types for per-type implementation and compatibility details.</p>
  </div>;
}

function TypeGroups({ groups, query, selectedType, onSelect, direction }) {
  const [typeSelections, setTypeSelections] = useState({});
  const [expandedUtilityId, setExpandedUtilityId] = useState(null);
  const filtered = groups.map((group) => ({ ...group, names: group.names.filter((name) => (group.category + " " + name).toLowerCase().includes(query.toLowerCase())) })).filter((group) => group.names.length);
  const selected = selectedType ? getTypeResources(selectedType.category, selectedType.name, direction) : null;
  return <div className="space-y-4">
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map((group) => <section key={group.category} className="rounded-xl border border-border bg-card p-4"><h3 className="font-semibold">{group.category}</h3><div className="mt-3 flex flex-wrap gap-2">{group.names.map((name) => <button key={name} type="button" onClick={() => onSelect({ category: group.category, name })} aria-pressed={selectedType?.name === name && selectedType?.category === group.category} className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${selectedType?.name === name && selectedType?.category === group.category ? "border-primary bg-primary/10 text-foreground" : "border-border bg-muted/40 hover:bg-muted"}`}>{name}</button>)}</div></section>)}{!filtered.length && <p className="text-sm text-muted-foreground">No matching types.</p>}</div>
    {selected && <section className="space-y-4 rounded-xl border border-primary/30 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">{direction === "input" ? "Input type details" : "Output type details"} · {selected.category}</p><h2 className="mt-1 text-xl font-semibold">{selected.name}</h2><p className="mt-1 text-sm text-muted-foreground">Provider, functionality, utility, setup and implementation file mapping.</p></div><span className="rounded-full border border-border px-2.5 py-1 text-xs">Hard-coded reference</span></div>
      <div className="rounded-lg border border-border bg-muted/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Registered Utility IDs & Execution Methods</h3><span className="text-xs text-muted-foreground">{getRegisteredUtilities(selected.category, direction).length} model assignments</span></div>
        {getRegisteredUtilities(selected.category, direction).length ? <div className="mt-3 max-h-[560px] overflow-auto"><div className="grid gap-2">{getRegisteredUtilities(selected.category, direction).map((utility, index) => {
          const contract = getUtilityContract(utility);
          const utilityKey = utility.provider + utility.model + utility.id + index;
          const isExpanded = expandedUtilityId === utilityKey;
          return <div key={utilityKey} className="rounded-lg border border-border bg-background">
            <button type="button" onClick={() => setExpandedUtilityId(isExpanded ? null : utilityKey)} aria-expanded={isExpanded} className="w-full p-3 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold">{utility.provider} · {utility.model}</span><span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase">{utility.level} · {utility.category}</span></div>
              <p className="mt-2 break-all font-mono text-xs">{utility.id}</p>
              {utility.modelKey && <p className="mt-1 break-all text-[11px] text-muted-foreground">Model key: {utility.modelKey} · API ID: {utility.apiModelId}</p>}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">Execution: <code>{utility.method}</code></span><span className="text-xs font-medium text-primary">{isExpanded ? "Hide details −" : "View details +"}</span></div>
            </button>
            {isExpanded && <div className="space-y-3 border-t border-border px-3 py-3">
              <div><h4 className="text-xs font-semibold">Description / Task Instruction</h4><p className="mt-1 text-xs leading-5 text-muted-foreground">{utility.description || "Description is not registered in the source catalogue."}</p></div>
              <div className="grid gap-3 md:grid-cols-2">
                <div><h4 className="text-xs font-semibold">Input Contract</h4><ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-5 text-muted-foreground">{contract.input.map((item) => <li key={item}>{item}</li>)}</ul></div>
                <div><h4 className="text-xs font-semibold">Output Contract</h4><ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-5 text-muted-foreground">{contract.output.map((item) => <li key={item}>{item}</li>)}</ul></div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-xs font-semibold">Sample Input & Output</h4><span className="text-[10px] uppercase tracking-wide text-muted-foreground">Illustrative · not executed</span></div>
                <div className="mt-2 grid gap-3 md:grid-cols-2">
                  <div><p className="text-[11px] font-semibold text-muted-foreground">INPUT</p><pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-background p-2 text-[11px] leading-5">{JSON.stringify(getUtilityExamples(utility).input, null, 2)}</pre></div>
                  <div><p className="text-[11px] font-semibold text-muted-foreground">OUTPUT</p><pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-background p-2 text-[11px] leading-5">{typeof getUtilityExamples(utility).output === "string" ? getUtilityExamples(utility).output : JSON.stringify(getUtilityExamples(utility).output, null, 2)}</pre></div>
                </div>
                <p className="mt-2 text-[11px] leading-5 text-muted-foreground">{getUtilityExamples(utility).note}</p>
              </div>
              <div><h4 className="text-xs font-semibold">Validation Rules</h4><ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-5 text-muted-foreground">{contract.validation.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <p className="rounded-md bg-muted/50 p-2 text-xs leading-5 text-muted-foreground">Execution notes: {contract.caveat}</p>
              <div className="space-y-1"><p className="break-all text-[11px] text-muted-foreground">Utility file: {utility.file}</p><p className="break-all text-[11px] text-muted-foreground">Setup file: {utility.setupFile}</p><p className="break-all text-[11px] text-muted-foreground">Test file: {utility.test}</p></div>
            </div>}
          </div>;
        })}</div></div> : <p className="mt-2 text-xs text-muted-foreground">No registered task utility matches this category. This type currently has no verified utility mapping.</p>}
      </div>
      <TypeResourceSelection selectedType={selected} direction={direction} selection={typeSelections[direction + ":" + selected.category + ":" + selected.name]} onSelectionChange={(next) => setTypeSelections((current) => ({ ...current, [direction + ":" + selected.category + ":" + selected.name]: next }))} />
      <div className="grid gap-3 lg:grid-cols-2">
        {[
          ["Providers & Models", selected.providers],
          ["Functionalities", selected.functionality],
          ["Utilities", selected.utilities],
          ["Setup & Integration Files", selected.setup],
          ["Implementation / Test / Reference Files", selected.files],
        ].map(([heading, items]) => <div key={heading} className="rounded-lg border border-border bg-muted/20 p-3"><h3 className="text-sm font-semibold">{heading}</h3><ul className="mt-2 space-y-2">{items.map((item) => <li key={item} className="break-words text-xs leading-5 text-muted-foreground">{item}</li>)}</ul></div>)}
        <div className="rounded-lg border border-border bg-muted/20 p-3"><h3 className="text-sm font-semibold">Processing & Workflow</h3><p className="mt-2 text-xs leading-5 text-muted-foreground">{direction === "input" ? "Receive → validate metadata → identify format → check provider capability → adapt request → process → normalize context." : "Select output format → check model/tool capability → generate → validate → render/convert if required → deliver."}</p><h3 className="mt-3 text-sm font-semibold">Compatibility / Current Status</h3><p className="mt-2 text-xs leading-5 text-muted-foreground">{selected.status}</p></div>
      </div>
      <p className="text-xs text-muted-foreground">File paths identify shared implementation/setup files; they are not separate files for every individual type. Unsupported or unverified functionality is labelled rather than assumed.</p>
    </section>}
  </div>;
}

export default function AIIoManagementPage() {
  const [tab, setTab] = useState("overview");
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState("All");
  const [selectedInputType, setSelectedInputType] = useState({ category: "Text & Language", name: "Plain text" });
  const [selectedOutputType, setSelectedOutputType] = useState({ category: "Text & Language", name: "Plain text" });
  const inputCount = INPUT_GROUPS.reduce((sum, group) => sum + group.names.length, 0);
  const outputCount = OUTPUT_GROUPS.reduce((sum, group) => sum + group.names.length, 0);
  const filteredCompatibility = useMemo(() => COMPATIBILITY.filter((item) => (providerFilter === "All" || item.provider === providerFilter) && (Object.values(item).join(" ").toLowerCase().includes(query.toLowerCase()))), [providerFilter, query]);
  const filteredUtilities = UTILITIES.filter((item) => Object.values(item).join(" ").toLowerCase().includes(query.toLowerCase()));

  return <AdminPageContainer>
    <PageHeader title="AI Input & Output Management" description="Hard-coded master catalogue of input types, output types, processing operations, verified model compatibility, utilities and end-to-end workflows." />
    <div className="flex flex-wrap gap-2">{TABS.map(([id,label]) => <button key={id} type="button" onClick={() => { setTab(id); setQuery(""); }} className={`rounded-xl px-3 py-2 text-sm font-medium transition ${tab === id ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"}`}>{label}</button>)}</div>
    {(tab === "formats" || tab === "input" || tab === "output" || tab === "compatibility" || tab === "utilities") && <div className="flex flex-col gap-2 sm:flex-row"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search types, models, utilities or files…" className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm sm:max-w-md" />{tab === "compatibility" && <select value={providerFilter} onChange={(event) => setProviderFilter(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm"><option>All</option><option>Anthropic</option><option>Google Gemini</option><option>Groq</option></select>}</div>}
    {tab === "formats" && <FormatCatalogue query={query} />}
    {tab === "overview" && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Input types" value={inputCount} /><Stat label="Output types" value={outputCount} /><Stat label="Processing groups" value={PROCESSING.length} /><Stat label="Compatibility entries" value={COMPATIBILITY.length} /></div><div className="grid gap-3 lg:grid-cols-2"><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Management scope</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">This page is a static reference catalogue. It does not configure providers, execute utilities, parse files, generate media, or claim support merely because a format is listed.</p><p className="mt-3 text-xs text-muted-foreground">All records in this page are hard-coded in the frontend source.</p></section><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Capability status definitions</h2><div className="mt-3 space-y-2 text-sm"><p><b>Native supported:</b> provider/model accepts or emits the format directly.</p><p><b>Utility supported:</b> an implemented utility or adapter handles the operation.</p><p><b>Conversion required:</b> a separate converter/processor is required.</p><p><b>Partial / unverified:</b> support is limited or has not been proven by tests.</p><p><b>Not supported:</b> known unsupported by the selected model/setup.</p></div></section></div></div>}
    {tab === "input" && <TypeGroups groups={INPUT_GROUPS} query={query} direction="input" selectedType={selectedInputType} onSelect={setSelectedInputType} />}
    {tab === "output" && <TypeGroups groups={OUTPUT_GROUPS} query={query} direction="output" selectedType={selectedOutputType} onSelect={setSelectedOutputType} />}
    {tab === "processing" && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{PROCESSING.map(([name,operations]) => <section key={name} className="rounded-xl border border-border bg-card p-4"><h3 className="font-semibold">{name}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{operations}</p></section>)}</div>}
    {tab === "compatibility" && <div className="space-y-3">{filteredCompatibility.map((item) => <section key={item.provider + item.model} className="rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">{item.provider}</p><h3 className="mt-1 font-semibold">{item.model}</h3></div><span className="rounded-full border border-border px-2.5 py-1 text-xs">{item.status}</span></div><div className="mt-3 grid gap-3 md:grid-cols-2"><div><p className="text-xs font-semibold text-muted-foreground">INPUT</p><p className="mt-1 text-sm">{item.input}</p></div><div><p className="text-xs font-semibold text-muted-foreground">OUTPUT</p><p className="mt-1 text-sm">{item.output}</p></div></div><p className="mt-3 text-xs leading-5 text-muted-foreground">Limitations: {item.caveat}</p></section>)}{!filteredCompatibility.length && <p className="text-sm text-muted-foreground">No matching compatibility entries.</p>}</div>}
    {tab === "utilities" && <div className="grid gap-3 lg:grid-cols-2">{filteredUtilities.map((item) => <section key={item.provider} className="rounded-xl border border-border bg-card p-4"><p className="text-xs font-semibold uppercase tracking-wider text-primary">{item.provider}</p><p className="mt-1 text-sm">{item.detail}</p><div className="mt-3 space-y-1 text-xs text-muted-foreground"><p className="break-all"><b>Utility:</b> {item.file}</p><p><b>Test:</b> {item.tests}</p></div></section>)}</div>}
    {tab === "workflows" && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{WORKFLOWS.map(([name,description],index) => <section key={name} className="rounded-xl border border-border bg-card p-4"><p className="text-xs font-semibold text-primary">STEP {String(index + 1).padStart(2,"0")}</p><h3 className="mt-1 font-semibold">{name}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></section>)}</div>}
  </AdminPageContainer>;
}
