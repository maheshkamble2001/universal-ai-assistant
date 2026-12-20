export const AETHER_MANAGEMENT_GROUPS = [
  {
    "id": "intelligence",
    "title": "AI & Intelligence Management"
  },
  {
    "id": "execution",
    "title": "AI Execution Management"
  },
  {
    "id": "io",
    "title": "AI Input & Output Processing Management"
  },
  {
    "id": "resources",
    "title": "Aether Resource & Infrastructure Management"
  },
  {
    "id": "evolution",
    "title": "AI Evolution & Knowledge Management"
  }
];

export const AETHER_MANAGEMENTS = [
  {
    "id": "provider",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Provider Management",
    "description": "Provider identity, API family, integration mode and connection requirements.",
    "examples": [
      "Anthropic",
      "Google Gemini",
      "Groq",
      "NVIDIA NIM",
      "DeepSeek",
      "OpenAI"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "PROVIDER-001",
        "name": "Anthropic",
        "category": "AI & Intelligence",
        "description": "Anthropic provider adapter and model catalogue are present in the backend integration.",
        "inputs": [
          "Provider API credentials / request configuration"
        ],
        "outputs": [
          "Provider model responses according to configured API capabilities"
        ],
        "related": "Open AI Model Management to view all catalogued models for this provider.",
        "files": "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
        "status": "Backend provider integration and model catalogue present; individual model/account availability must be checked."
      },
      {
        "id": "PROVIDER-002",
        "name": "Google Gemini",
        "category": "AI & Intelligence",
        "description": "Google Gemini provider adapter and model catalogue are present in the backend integration.",
        "inputs": [
          "Provider API credentials / request configuration"
        ],
        "outputs": [
          "Provider model responses according to configured API capabilities"
        ],
        "related": "Open AI Model Management to view all catalogued models for this provider.",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js; backend-new/src/modules/ai/providers/google-gemini/models/",
        "status": "Backend provider integration and model catalogue present; individual model/account availability must be checked."
      },
      {
        "id": "PROVIDER-003",
        "name": "Groq",
        "category": "AI & Intelligence",
        "description": "Groq provider adapter and model catalogue are present in the backend integration.",
        "inputs": [
          "Provider API credentials / request configuration"
        ],
        "outputs": [
          "Provider model responses according to configured API capabilities"
        ],
        "related": "Open AI Model Management to view all catalogued models for this provider.",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Backend provider integration and model catalogue present; individual model/account availability must be checked."
      },
      {
        "id": "PROVIDER-004",
        "name": "NVIDIA NIM",
        "category": "AI & Intelligence",
        "description": "NVIDIA NIM provider adapter and model catalogue are present in the backend integration.",
        "inputs": [
          "Provider API credentials / request configuration"
        ],
        "outputs": [
          "Provider model responses according to configured API capabilities"
        ],
        "related": "Open AI Model Management to view all catalogued models for this provider.",
        "files": "backend-new/src/modules/ai/providers/nvidia-nim/catalog/model-catalog.js",
        "status": "Backend provider integration and model catalogue present; individual model/account availability must be checked."
      },
      {
        "id": "PROVIDER-005",
        "name": "DeepSeek",
        "category": "AI & Intelligence",
        "description": "DeepSeek provider adapter and model catalogue are present in the backend integration.",
        "inputs": [
          "Provider API credentials / request configuration"
        ],
        "outputs": [
          "Provider model responses according to configured API capabilities"
        ],
        "related": "Open AI Model Management to view all catalogued models for this provider.",
        "files": "backend-new/src/modules/ai/providers/deepseek/catalog/model-catalog.js",
        "status": "Backend provider integration and model catalogue present; individual model/account availability must be checked."
      },
      {
        "id": "PROVIDER-006",
        "name": "OpenAI",
        "category": "AI & Intelligence",
        "description": "OpenAI provider adapter and model catalogue are present in the backend integration.",
        "inputs": [
          "Provider API credentials / request configuration"
        ],
        "outputs": [
          "Provider model responses according to configured API capabilities"
        ],
        "related": "Open AI Model Management to view all catalogued models for this provider.",
        "files": "backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js",
        "status": "Backend provider integration and model catalogue present; individual model/account availability must be checked."
      }
    ]
  },
  {
    "id": "model",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Model Management",
    "description": "All models present in integrated provider model catalogues and model-specific setup folders. Availability and verification status are shown per model.",
    "examples": [
      "Claude Haiku 5.5",
      "Claude Sonnet 4",
      "Claude Opus 4",
      "Gemini Robotics ER 2 Preview",
      "Gemini 3.6 Flash",
      "Gemini 3.1 Flash Lite",
      "Gemini 3.1 Flash TTS",
      "Gemma 4 26B"
    ],
    "fields": [
      "ID",
      "Name",
      "Provider",
      "API model ID",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Integration / verification status"
    ],
    "records": [
      {
        "id": "MODEL-001",
        "name": "Claude Haiku 5.5",
        "category": "AI & Intelligence",
        "description": "Claude Haiku 5.5 · API model ID: claude-haiku-5-5 · Provider: Anthropic.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Anthropic (PROVIDER-001); API model ID: claude-haiku-5-5",
        "files": "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
        "status": "Main AI model; previously verified by provider test. Source: backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-002",
        "name": "Claude Sonnet 4",
        "category": "AI & Intelligence",
        "description": "Claude Sonnet 4 · API model ID: claude-sonnet-4-20250514 · Provider: Anthropic.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Anthropic (PROVIDER-001); API model ID: claude-sonnet-4-20250514",
        "files": "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-003",
        "name": "Claude Opus 4",
        "category": "AI & Intelligence",
        "description": "Claude Opus 4 · API model ID: claude-opus-4-20250514 · Provider: Anthropic.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Anthropic (PROVIDER-001); API model ID: claude-opus-4-20250514",
        "files": "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-004",
        "name": "Gemini Robotics ER 2 Preview",
        "category": "AI & Intelligence",
        "description": "Gemini Robotics ER 2 Preview · API model ID: gemini-robotics-er-2-preview · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-robotics-er-2-preview",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-005",
        "name": "Gemini 3.6 Flash",
        "category": "AI & Intelligence",
        "description": "Gemini 3.6 Flash · API model ID: gemini-3.6-flash · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.6-flash",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-006",
        "name": "Gemini 3.1 Flash Lite",
        "category": "AI & Intelligence",
        "description": "Gemini 3.1 Flash Lite · API model ID: gemini-3.1-flash-lite · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.1-flash-lite",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-007",
        "name": "Gemini 3.1 Flash TTS",
        "category": "AI & Intelligence",
        "description": "Gemini 3.1 Flash TTS · API model ID: gemini-3.1-flash-tts-preview · Provider: Google Gemini.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.1-flash-tts-preview",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-008",
        "name": "Gemma 4 26B",
        "category": "AI & Intelligence",
        "description": "Gemma 4 26B · API model ID: gemma-4-26b-a4b-it · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemma-4-26b-a4b-it",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-009",
        "name": "Gemma 4 31B",
        "category": "AI & Intelligence",
        "description": "Gemma 4 31B · API model ID: gemma-4-31b-it · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemma-4-31b-it",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-010",
        "name": "Gemini 3 Flash",
        "category": "AI & Intelligence",
        "description": "Gemini 3 Flash · API model ID: gemini-3-flash-preview · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3-flash-preview",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-011",
        "name": "Gemini 2.5 Flash Lite",
        "category": "AI & Intelligence",
        "description": "Gemini 2.5 Flash Lite · API model ID: gemini-2.5-flash-lite · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-2.5-flash-lite",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Restricted for new projects; do not automatically call. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-012",
        "name": "Gemini 2.5 Flash TTS",
        "category": "AI & Intelligence",
        "description": "Gemini 2.5 Flash TTS · API model ID: gemini-2.5-flash-preview-tts · Provider: Google Gemini.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-2.5-flash-preview-tts",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; endpoint/account access requires verification. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-013",
        "name": "Gemini Embedding 2",
        "category": "AI & Intelligence",
        "description": "Gemini Embedding 2 · API model ID: gemini-embedding-2 · Provider: Google Gemini.",
        "inputs": [
          "Embedding / text and supported modalities"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-embedding-2",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint probe passed previously. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-014",
        "name": "Lyria Realtime",
        "category": "AI & Intelligence",
        "description": "Lyria Realtime · API model ID: lyria-realtime-exp · Provider: Google Gemini.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: lyria-realtime-exp",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Endpoint documented; dedicated adapter required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-015",
        "name": "Gemini 4 Live",
        "category": "AI & Intelligence",
        "description": "Gemini 4 Live · API model ID: gemini-4-live · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-4-live",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-016",
        "name": "Gemini 4 Live Translate",
        "category": "AI & Intelligence",
        "description": "Gemini 4 Live Translate · API model ID: gemini-4-live-translate · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-4-live-translate",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-017",
        "name": "Gemini 3.8 Live",
        "category": "AI & Intelligence",
        "description": "Gemini 3.8 Live · API model ID: gemini-3.8-live · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.8-live",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-018",
        "name": "Gemini 3.8 Live Extended Thinking",
        "category": "AI & Intelligence",
        "description": "Gemini 3.8 Live Extended Thinking · API model ID: gemini-3.8-live-extended-thinking · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.8-live-extended-thinking",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-019",
        "name": "Gemini 3.5 Transcribe Live",
        "category": "AI & Intelligence",
        "description": "Gemini 3.5 Transcribe Live · API model ID: gemini-3.5-transcribe-live · Provider: Google Gemini.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.5-transcribe-live",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-020",
        "name": "Gemini 3.5 Live Translate",
        "category": "AI & Intelligence",
        "description": "Gemini 3.5 Live Translate · API model ID: gemini-3.5-live-translate-preview · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.5-live-translate-preview",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-021",
        "name": "Gemini 3 Flash Live",
        "category": "AI & Intelligence",
        "description": "Gemini 3 Flash Live · API model ID: gemini-3.1-flash-live-preview · Provider: Google Gemini.",
        "inputs": [
          "Multimodal / realtime as catalogued"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3.1-flash-live-preview",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-022",
        "name": "Gemini 2.5 Flash Native Audio Dialog",
        "category": "AI & Intelligence",
        "description": "Gemini 2.5 Flash Native Audio Dialog · API model ID: gemini-2.5-flash-native-audio-preview-12-2025 · Provider: Google Gemini.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-2.5-flash-native-audio-preview-12-2025",
        "files": "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
        "status": "Catalogued; Live handshake required. Source: backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-023",
        "name": "Gemini 3.8 Flash",
        "category": "AI & Intelligence",
        "description": "Gemini 3.8 Flash · API model ID: gemini-3-8-flash · Provider: Google Gemini.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Google Gemini (PROVIDER-002); API model ID: gemini-3-8-flash",
        "files": "backend-new/src/modules/ai/providers/gemini-3-8-flash/setup.js; utility.js",
        "status": "Separate model-specific provider setup exists; account verification required. Source: backend-new/src/modules/ai/providers/gemini-3-8-flash/setup.js; utility.js"
      },
      {
        "id": "MODEL-024",
        "name": "OpenAI GPT OSS 120B",
        "category": "AI & Intelligence",
        "description": "OpenAI GPT OSS 120B · API model ID: openai/gpt-oss-120b · Provider: Groq.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: openai/gpt-oss-120b",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-025",
        "name": "OpenAI GPT OSS 20B",
        "category": "AI & Intelligence",
        "description": "OpenAI GPT OSS 20B · API model ID: openai/gpt-oss-20b · Provider: Groq.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: openai/gpt-oss-20b",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-026",
        "name": "OpenAI GPT OSS Safeguard 20B",
        "category": "AI & Intelligence",
        "description": "OpenAI GPT OSS Safeguard 20B · API model ID: openai/gpt-oss-safeguard-20b · Provider: Groq.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: openai/gpt-oss-safeguard-20b",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-027",
        "name": "Whisper Large V3",
        "category": "AI & Intelligence",
        "description": "Whisper Large V3 · API model ID: whisper-large-v3 · Provider: Groq.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: whisper-large-v3",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-028",
        "name": "Whisper Large V3 Turbo",
        "category": "AI & Intelligence",
        "description": "Whisper Large V3 Turbo · API model ID: whisper-large-v3-turbo · Provider: Groq.",
        "inputs": [
          "Audio / text as applicable"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: whisper-large-v3-turbo",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-029",
        "name": "Llama Prompt Guard 2 22M",
        "category": "AI & Intelligence",
        "description": "Llama Prompt Guard 2 22M · API model ID: meta-llama/llama-prompt-guard-2-22m · Provider: Groq.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: meta-llama/llama-prompt-guard-2-22m",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-030",
        "name": "Llama Prompt Guard 2 86M",
        "category": "AI & Intelligence",
        "description": "Llama Prompt Guard 2 86M · API model ID: meta-llama/llama-prompt-guard-2-86m · Provider: Groq.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "Groq (PROVIDER-003); API model ID: meta-llama/llama-prompt-guard-2-86m",
        "files": "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
        "status": "Model-specific setup and utility integration present. Source: backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-031",
        "name": "Llama 3.1 8B Instruct",
        "category": "AI & Intelligence",
        "description": "Llama 3.1 8B Instruct · API model ID: meta/llama-3.1-8b-instruct · Provider: NVIDIA NIM.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "NVIDIA NIM (PROVIDER-004); API model ID: meta/llama-3.1-8b-instruct",
        "files": "backend-new/src/modules/ai/providers/nvidia-nim/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/nvidia-nim/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-032",
        "name": "Llama 3.1 70B Instruct",
        "category": "AI & Intelligence",
        "description": "Llama 3.1 70B Instruct · API model ID: meta/llama-3.1-70b-instruct · Provider: NVIDIA NIM.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "NVIDIA NIM (PROVIDER-004); API model ID: meta/llama-3.1-70b-instruct",
        "files": "backend-new/src/modules/ai/providers/nvidia-nim/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/nvidia-nim/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-033",
        "name": "DeepSeek Chat",
        "category": "AI & Intelligence",
        "description": "DeepSeek Chat · API model ID: deepseek-chat · Provider: DeepSeek.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "DeepSeek (PROVIDER-005); API model ID: deepseek-chat",
        "files": "backend-new/src/modules/ai/providers/deepseek/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/deepseek/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-034",
        "name": "DeepSeek Reasoner",
        "category": "AI & Intelligence",
        "description": "DeepSeek Reasoner · API model ID: deepseek-reasoner · Provider: DeepSeek.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "DeepSeek (PROVIDER-005); API model ID: deepseek-reasoner",
        "files": "backend-new/src/modules/ai/providers/deepseek/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/deepseek/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-035",
        "name": "GPT-4.1",
        "category": "AI & Intelligence",
        "description": "GPT-4.1 · API model ID: gpt-4.1 · Provider: OpenAI.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "OpenAI (PROVIDER-006); API model ID: gpt-4.1",
        "files": "backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-036",
        "name": "GPT-4.1 mini",
        "category": "AI & Intelligence",
        "description": "GPT-4.1 mini · API model ID: gpt-4.1-mini · Provider: OpenAI.",
        "inputs": [
          "Text; image/video only where listed by provider catalogue"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "OpenAI (PROVIDER-006); API model ID: gpt-4.1-mini",
        "files": "backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js"
      },
      {
        "id": "MODEL-037",
        "name": "Text Embedding 3 Small",
        "category": "AI & Intelligence",
        "description": "Text Embedding 3 Small · API model ID: text-embedding-3-small · Provider: OpenAI.",
        "inputs": [
          "Embedding / text and supported modalities"
        ],
        "outputs": [
          "Model-specific response / result"
        ],
        "related": "OpenAI (PROVIDER-006); API model ID: text-embedding-3-small",
        "files": "backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js",
        "status": "Catalogued; connection test required. Source: backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js"
      }
    ]
  },
  {
    "id": "capability",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Capability Management",
    "description": "Verified and documented capabilities with limitations and evidence.",
    "examples": [
      "Text generation",
      "Text summarization",
      "Question answering",
      "Information extraction",
      "Code generation",
      "Visual understanding",
      "Audio understanding",
      "Function and tool calling",
      "Embeddings"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "CAPABILITY-001",
        "name": "Text generation",
        "category": "AI & Intelligence",
        "description": "Text generation — Verified and documented capabilities with limitations and evidence.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "CAPABILITY-002",
        "name": " image understanding",
        "category": "AI & Intelligence",
        "description": " image understanding — Verified and documented capabilities with limitations and evidence.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "CAPABILITY-003",
        "name": "Embeddings",
        "category": "AI & Intelligence",
        "description": "Convert supported input into vector representations for semantic search and similarity workflows.",
        "inputs": [
          "Text or supported modality payload"
        ],
        "outputs": [
          "Embedding vectors"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Provider model setup and embedding utility references",
        "status": "Capability category; verify availability for each linked model."
      },
      {
        "id": "CAPABILITY-004",
        "name": "Speech generation (TTS)",
        "category": "Audio",
        "description": "Generate spoken audio from text.",
        "inputs": [
          "Text and voice / generation configuration"
        ],
        "outputs": [
          "Audio"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Provider speech-generation setup and utility",
        "status": "Capability category; verify availability for each linked model."
      },
      {
        "id": "CAPABILITY-005",
        "name": "Speech transcription",
        "category": "Audio",
        "description": "Convert audio input into text.",
        "inputs": [
          "Audio"
        ],
        "outputs": [
          "Transcribed text"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Provider transcription setup and utility",
        "status": "Capability category; verify availability for each linked model."
      },
      {
        "id": "CAPABILITY-006",
        "name": "Audio translation",
        "category": "Audio",
        "description": "Translate spoken audio or audio-derived content where supported.",
        "inputs": [
          "Audio"
        ],
        "outputs": [
          "Translated text or audio, depending on integration"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Provider audio-translation setup",
        "status": "Capability category; verify availability for each linked model."
      },
      {
        "id": "CAPABILITY-007",
        "name": "Realtime audio interaction",
        "category": "Audio",
        "description": "Support streaming or realtime audio conversations.",
        "inputs": [
          "Realtime audio / text stream"
        ],
        "outputs": [
          "Realtime audio / text response"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Dedicated realtime adapter and session setup",
        "status": "Requires model-specific realtime handshake verification."
      },
      {
        "id": "CAPABILITY-008",
        "name": "Robotics reasoning",
        "category": "Specialized",
        "description": "Interpret robotics-oriented instructions and spatial / action context where supported.",
        "inputs": [
          "Robotics task and supported sensor / spatial context"
        ],
        "outputs": [
          "Structured robotics reasoning or action-oriented result"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Robotics model setup and utility",
        "status": "Requires model-specific verification; not equivalent to controlling a robot."
      },
      {
        "id": "CAPABILITY-009",
        "name": "Content moderation and safety classification",
        "category": "Safety",
        "description": "Classify content for safety or policy-related signals.",
        "inputs": [
          "Text or supported content"
        ],
        "outputs": [
          "Moderation / classification result"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Provider moderation setup and utility",
        "status": "Capability category; verify availability for each linked model."
      },
      {
        "id": "CAPABILITY-010",
        "name": "Reasoning",
        "category": "AI & Intelligence",
        "description": "Perform multi-step reasoning over supported inputs.",
        "inputs": [
          "Text and task context"
        ],
        "outputs": [
          "Reasoned response"
        ],
        "related": "Model-specific mapping is shown through Model Management navigation.",
        "files": "Provider model setup",
        "status": "Capability category; verify availability for each linked model."
      },
      {
        "id": "CAPABILITY-011",
        "name": "Text summarization",
        "category": "Text",
        "description": "Condense supported text or documents into shorter, key-point-focused output.",
        "inputs": [
          "Text or extracted document content"
        ],
        "outputs": [
          "Summary, key points"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-012",
        "name": "Question answering",
        "category": "Text",
        "description": "Answer questions using supplied prompts and supported context.",
        "inputs": [
          "Question and context"
        ],
        "outputs": [
          "Answer with relevant context"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-013",
        "name": "Information extraction",
        "category": "Data",
        "description": "Extract named entities, facts, fields and key information from supported content.",
        "inputs": [
          "Text or supported document content"
        ],
        "outputs": [
          "Extracted facts and fields"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-014",
        "name": "Text classification",
        "category": "Data",
        "description": "Assign labels or categories to supported text according to instructions.",
        "inputs": [
          "Text and classification labels or criteria"
        ],
        "outputs": [
          "Class label and rationale"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-015",
        "name": "Language translation",
        "category": "Language",
        "description": "Translate text between supported languages.",
        "inputs": [
          "Source text and target language"
        ],
        "outputs": [
          "Translated text"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-016",
        "name": "Code generation",
        "category": "Development",
        "description": "Generate code or development artefacts from instructions.",
        "inputs": [
          "Requirements, context and target language"
        ],
        "outputs": [
          "Source code or development artefact"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-017",
        "name": "Code understanding and explanation",
        "category": "Development",
        "description": "Explain, inspect and reason about supplied source code.",
        "inputs": [
          "Source code and question"
        ],
        "outputs": [
          "Explanation, findings or suggested changes"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-018",
        "name": "Structured output generation",
        "category": "Data",
        "description": "Return responses in a requested structured format such as JSON or schema-constrained output.",
        "inputs": [
          "Prompt, data and output schema"
        ],
        "outputs": [
          "Structured data"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-019",
        "name": "Mathematical and scientific problem solving",
        "category": "Specialized",
        "description": "Work through mathematical or scientific questions within the model's supported reasoning scope.",
        "inputs": [
          "Problem statement and relevant data"
        ],
        "outputs": [
          "Explanation, calculation or result"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-020",
        "name": "Document understanding",
        "category": "Documents",
        "description": "Understand supported document content and answer questions or extract information.",
        "inputs": [
          "Supported document or extracted text"
        ],
        "outputs": [
          "Answers, summary or extracted data"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-021",
        "name": "Visual understanding",
        "category": "Vision",
        "description": "Interpret supported image inputs and answer visual questions.",
        "inputs": [
          "Supported image and prompt"
        ],
        "outputs": [
          "Visual description or analysis"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-022",
        "name": "Audio understanding",
        "category": "Audio",
        "description": "Interpret supported audio input or audio-derived content.",
        "inputs": [
          "Audio or transcript, depending on model integration"
        ],
        "outputs": [
          "Transcript, summary or audio interpretation"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-023",
        "name": "Function and tool calling",
        "category": "Execution",
        "description": "Select and invoke declared tools or functions when supported by the provider integration.",
        "inputs": [
          "Prompt, tool definitions and arguments"
        ],
        "outputs": [
          "Tool call or function arguments"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-024",
        "name": "Multilingual understanding",
        "category": "Language",
        "description": "Understand and respond across languages supported by the model.",
        "inputs": [
          "Multilingual text or supported input"
        ],
        "outputs": [
          "Language-aware response"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      },
      {
        "id": "CAPABILITY-025",
        "name": "Data analysis and interpretation",
        "category": "Data",
        "description": "Interpret supplied structured data and explain patterns or results.",
        "inputs": [
          "Tables, records or structured data"
        ],
        "outputs": [
          "Analysis, findings or explanation"
        ],
        "related": "Model-specific links are added only when the provider setup and model support are confirmed.",
        "files": "Relevant provider model setup, utility and tests must be verified before enabling this capability.",
        "status": "Capability catalogue entry; not a claim that every configured model supports it."
      }
    ]
  },
  {
    "id": "utilities",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Utilities Management",
    "description": "Implemented task utilities with their real project use cases, provider/model coverage, implementation, setup, tests and documentation.",
    "examples": [
      "Claude Haiku task utilities",
      "Google Gemini task utilities",
      "Groq task utilities"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Uses",
      "Required inputs",
      "Expected outputs",
      "Provider / Models",
      "Implementation file",
      "Provider setup files",
      "Test files",
      "Documentation",
      "Integration / verification status"
    ],
    "records": [
      {
        "id": "UTIL-CLAUDE-answer",
        "name": "Answer",
        "category": "communication",
        "description": "Answer utility for communication tasks.",
        "uses": "Answer accurately and directly; state uncertainty when needed.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-explain",
        "name": "Explain",
        "category": "communication",
        "description": "Explain utility for communication tasks.",
        "uses": "Explain clearly at the requested level with useful examples.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-summarize",
        "name": "Summarize",
        "category": "analysis",
        "description": "Summarize utility for analysis tasks.",
        "uses": "Summarize supplied content while preserving important facts and conclusions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-analyze",
        "name": "Analyze",
        "category": "analysis",
        "description": "Analyze utility for analysis tasks.",
        "uses": "Analyze systematically; separate evidence, inference, risks and conclusions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-compare",
        "name": "Compare",
        "category": "analysis",
        "description": "Compare utility for analysis tasks.",
        "uses": "Compare items using relevant criteria and state similarities and differences.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-extract",
        "name": "Extract information",
        "category": "extraction",
        "description": "Extract information utility for extraction tasks.",
        "uses": "Extract requested facts faithfully; do not infer missing values.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-classify",
        "name": "Classify",
        "category": "classification",
        "description": "Classify utility for classification tasks.",
        "uses": "Classify content using requested labels and flag ambiguity.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-translate",
        "name": "Translate",
        "category": "language",
        "description": "Translate utility for language tasks.",
        "uses": "Translate faithfully while preserving meaning, tone, names, numbers and formatting.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-rewrite",
        "name": "Rewrite",
        "category": "writing",
        "description": "Rewrite utility for writing tasks.",
        "uses": "Rewrite for the requested audience, tone and purpose without changing meaning.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-proofread",
        "name": "Proofread",
        "category": "writing",
        "description": "Proofread utility for writing tasks.",
        "uses": "Correct grammar, spelling, punctuation and clarity while preserving meaning.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-brainstorm",
        "name": "Brainstorm",
        "category": "ideation",
        "description": "Brainstorm utility for ideation tasks.",
        "uses": "Generate diverse relevant ideas, avoid duplicates and briefly explain each.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-plan",
        "name": "Plan",
        "category": "planning",
        "description": "Plan utility for planning tasks.",
        "uses": "Create actionable steps, dependencies, risks and completion criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-reason",
        "name": "Reason through a problem",
        "category": "reasoning",
        "description": "Reason through a problem utility for reasoning tasks.",
        "uses": "Solve carefully and present key reasoning and a verifiable conclusion without hidden chain-of-thought.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-code_generate",
        "name": "Generate code",
        "category": "software",
        "description": "Generate code utility for software tasks.",
        "uses": "Produce maintainable code following stated language, environment and constraints.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-code_review",
        "name": "Review code",
        "category": "software",
        "description": "Review code utility for software tasks.",
        "uses": "Review correctness, security, maintainability and performance; prioritize actionable findings.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-debug",
        "name": "Debug code",
        "category": "software",
        "description": "Debug code utility for software tasks.",
        "uses": "Diagnose failures from supplied evidence and provide a minimal fix.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-image_understanding",
        "name": "Understand images",
        "category": "multimodal",
        "description": "Understand images utility for multimodal tasks.",
        "uses": "Analyze supplied images; distinguish visible evidence from uncertain interpretation.",
        "inputs": [
          "Text instruction and supported image / scene context"
        ],
        "outputs": [
          "Textual scene interpretation or robotics-oriented analysis; no physical robot action"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-pdf_analysis",
        "name": "Analyze PDF",
        "category": "documents",
        "description": "Analyze PDF utility for documents tasks.",
        "uses": "Analyze supplied PDF text, tables, charts and page visuals; cite page numbers when useful.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-structured_extract",
        "name": "Structured extraction",
        "category": "data",
        "description": "Structured extraction utility for data tasks.",
        "uses": "Extract requested information into the exact supplied JSON schema.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-data_transform",
        "name": "Transform data",
        "category": "data",
        "description": "Transform data utility for data tasks.",
        "uses": "Transform supplied data while preserving values and reporting lossy changes.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-tool_selection",
        "name": "Select tools",
        "category": "tools",
        "description": "Select tools utility for tools tasks.",
        "uses": "Choose only supplied appropriate tools; otherwise answer directly.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-shorten",
        "name": "Shorten text",
        "category": "writing",
        "description": "Shorten text utility for writing tasks.",
        "uses": "Shorten supplied text while preserving essential meaning.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-expand",
        "name": "Expand text",
        "category": "writing",
        "description": "Expand text utility for writing tasks.",
        "uses": "Expand supplied points into clear prose without inventing facts.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-change_tone",
        "name": "Change tone",
        "category": "writing",
        "description": "Change tone utility for writing tasks.",
        "uses": "Adjust tone while preserving meaning and facts.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-format_text",
        "name": "Format text",
        "category": "writing",
        "description": "Format text utility for writing tasks.",
        "uses": "Format supplied content into a requested readable structure.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-generate_title",
        "name": "Generate title",
        "category": "writing",
        "description": "Generate title utility for writing tasks.",
        "uses": "Create concise relevant titles for supplied content.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-extract_keywords",
        "name": "Extract keywords",
        "category": "extraction",
        "description": "Extract keywords utility for extraction tasks.",
        "uses": "Extract relevant keywords and phrases from supplied content.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-detect_sentiment",
        "name": "Detect sentiment",
        "category": "classification",
        "description": "Detect sentiment utility for classification tasks.",
        "uses": "Identify expressed sentiment and cite textual signals.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-detect_intent",
        "name": "Detect intent",
        "category": "classification",
        "description": "Detect intent utility for classification tasks.",
        "uses": "Identify likely communicative intent and flag ambiguity.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-outline",
        "name": "Create outline",
        "category": "planning",
        "description": "Create outline utility for planning tasks.",
        "uses": "Create a logical outline with sections and hierarchy.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-key_points",
        "name": "Identify key points",
        "category": "extraction",
        "description": "Identify key points utility for extraction tasks.",
        "uses": "Identify central points, supporting details and caveats.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-faq_generate",
        "name": "Generate FAQs",
        "category": "writing",
        "description": "Generate FAQs utility for writing tasks.",
        "uses": "Create useful source-grounded questions and answers.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-email_draft",
        "name": "Draft email",
        "category": "writing",
        "description": "Draft email utility for writing tasks.",
        "uses": "Draft an email using supplied purpose, facts and tone.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-meeting_notes",
        "name": "Structure meeting notes",
        "category": "productivity",
        "description": "Structure meeting notes utility for productivity tasks.",
        "uses": "Turn supplied notes into topics, decisions and action items.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-action_items",
        "name": "Extract action items",
        "category": "extraction",
        "description": "Extract action items utility for extraction tasks.",
        "uses": "Extract actions, owners and deadlines only when stated.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-generate_test_cases",
        "name": "Generate test cases",
        "category": "software",
        "description": "Generate test cases utility for software tasks.",
        "uses": "Create positive, negative, boundary and regression test cases.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-requirements_analysis",
        "name": "Analyze requirements",
        "category": "analysis",
        "description": "Analyze requirements utility for analysis tasks.",
        "uses": "Derive functional and non-functional requirements and acceptance criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-write_sop",
        "name": "Write procedure",
        "category": "documentation",
        "description": "Write procedure utility for documentation tasks.",
        "uses": "Create repeatable procedures with prerequisites, steps and exceptions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-create_proposal",
        "name": "Create proposal",
        "category": "writing",
        "description": "Create proposal utility for writing tasks.",
        "uses": "Prepare a structured proposal grounded in supplied facts and goals.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-decision_matrix",
        "name": "Build decision matrix",
        "category": "decision",
        "description": "Build decision matrix utility for decision tasks.",
        "uses": "Compare options against explicit criteria, weights and evidence.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-risk_assessment",
        "name": "Assess risks",
        "category": "risk",
        "description": "Assess risks utility for risk tasks.",
        "uses": "Identify risks, likelihood, impact, mitigations and uncertainty.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-research_synthesis",
        "name": "Synthesize research",
        "category": "research",
        "description": "Synthesize research utility for research tasks.",
        "uses": "Synthesize supplied sources only; identify evidence gaps without claiming to browse.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-document_review",
        "name": "Review document",
        "category": "documents",
        "description": "Review document utility for documents tasks.",
        "uses": "Review supplied documents for completeness, consistency and clarity.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-sql_assistance",
        "name": "Assist with SQL",
        "category": "data",
        "description": "Assist with SQL utility for data tasks.",
        "uses": "Draft or review SQL using supplied schema; do not claim execution.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-data_quality_review",
        "name": "Review data quality",
        "category": "data",
        "description": "Review data quality utility for data tasks.",
        "uses": "Identify missing, inconsistent, duplicate or invalid supplied data.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-presentation_outline",
        "name": "Plan presentation",
        "category": "communication",
        "description": "Plan presentation utility for communication tasks.",
        "uses": "Create slide-by-slide narrative, key messages and evidence suggestions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-learning_plan",
        "name": "Create learning plan",
        "category": "learning",
        "description": "Create learning plan utility for learning tasks.",
        "uses": "Create staged learning objectives, practice and checkpoints.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-long_document_synthesis",
        "name": "Synthesize long documents",
        "category": "documents",
        "description": "Synthesize long documents utility for documents tasks.",
        "uses": "Synthesize supplied document content while retaining source distinctions and conflicts.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-project_plan",
        "name": "Create project plan",
        "category": "planning",
        "description": "Create project plan utility for planning tasks.",
        "uses": "Build scope, phases, deliverables, dependencies, milestones, risks and acceptance criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-technical_architecture",
        "name": "Design technical architecture",
        "category": "software",
        "description": "Design technical architecture utility for software tasks.",
        "uses": "Propose components, boundaries, data flows, interfaces, security and trade-offs from supplied constraints.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-business_strategy",
        "name": "Develop strategy",
        "category": "strategy",
        "description": "Develop strategy utility for strategy tasks.",
        "uses": "Develop strategic options, priorities, risks and measures from supplied context.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-comprehensive_report",
        "name": "Create comprehensive report",
        "category": "writing",
        "description": "Create comprehensive report utility for writing tasks.",
        "uses": "Produce executive summary, evidence, analysis, options and limitations.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-workflow_design",
        "name": "Design workflow",
        "category": "workflow",
        "description": "Design workflow utility for workflow tasks.",
        "uses": "Design actors, stages, inputs, outputs, decisions, exceptions and completion conditions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-migration_plan",
        "name": "Plan migration",
        "category": "software",
        "description": "Plan migration utility for software tasks.",
        "uses": "Create safe sequencing, compatibility, rollback and validation plans.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-systematic_code_change",
        "name": "Plan code change",
        "category": "software",
        "description": "Plan code change utility for software tasks.",
        "uses": "Break broad code changes into scoped implementation and verification steps.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-knowledge_synthesis",
        "name": "Synthesize knowledge",
        "category": "knowledge",
        "description": "Synthesize knowledge utility for knowledge tasks.",
        "uses": "Combine supplied inputs into a structured brief preserving provenance and uncertainty.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-goal_roadmap",
        "name": "Create goal roadmap",
        "category": "planning",
        "description": "Create goal roadmap utility for planning tasks.",
        "uses": "Translate broad goals into outcomes, milestones and measurable checkpoints.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-task_decomposition",
        "name": "Decompose complex task",
        "category": "orchestration",
        "description": "Decompose complex task utility for orchestration tasks.",
        "uses": "Break complex objectives into ordered subtasks with dependencies and completion criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-multi_step_solution",
        "name": "Design multi-step solution",
        "category": "reasoning",
        "description": "Design multi-step solution utility for reasoning tasks.",
        "uses": "Develop staged solutions with decisions, alternatives, risks and validation gates.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-root_cause_analysis",
        "name": "Perform root-cause analysis",
        "category": "analysis",
        "description": "Perform root-cause analysis utility for analysis tasks.",
        "uses": "Analyze supplied evidence, test competing hypotheses and propose corrective actions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-complex_decision_analysis",
        "name": "Analyze complex decision",
        "category": "decision",
        "description": "Analyze complex decision utility for decision tasks.",
        "uses": "Structure high-impact decisions around constraints, trade-offs and uncertainty.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-program_roadmap",
        "name": "Create program roadmap",
        "category": "planning",
        "description": "Create program roadmap utility for planning tasks.",
        "uses": "Create multi-workstream roadmaps with governance, dependencies and checkpoints.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-multi_source_consistency",
        "name": "Check cross-source consistency",
        "category": "analysis",
        "description": "Check cross-source consistency utility for analysis tasks.",
        "uses": "Find contradictions, duplicated claims and gaps across supplied sources.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-tool_orchestration_plan",
        "name": "Plan tool orchestration",
        "category": "tools",
        "description": "Plan tool orchestration utility for tools tasks.",
        "uses": "Sequence only supplied tools with validated inputs, outputs and recovery paths.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-solution_architecture_review",
        "name": "Review solution architecture",
        "category": "software",
        "description": "Review solution architecture utility for software tasks.",
        "uses": "Evaluate architecture against requirements, security and quality attributes.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-CLAUDE-execution_blueprint",
        "name": "Create execution blueprint",
        "category": "orchestration",
        "description": "Create execution blueprint utility for orchestration tasks.",
        "uses": "Create end-to-end work breakdown, prerequisites, roles, quality gates and acceptance criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Anthropic; Models: Claude Haiku 5.5",
        "files": "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js · backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/anthropic/utility.js · backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js · backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js · backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
        "status": "Implemented in shared utility service; provider setup and test references are present. Prior Claude capability test run passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/anthropic/utility.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js"
        ],
        "provider": "Anthropic",
        "models": [
          "Claude Haiku 5.5"
        ]
      },
      {
        "id": "UTIL-GEMINI-answer",
        "name": "Answer",
        "category": "communication",
        "description": "Answer utility for communication tasks.",
        "uses": "Answer directly and accurately; distinguish known facts from uncertainty.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-explain",
        "name": "Explain",
        "category": "communication",
        "description": "Explain utility for communication tasks.",
        "uses": "Explain the supplied topic at the requested level with useful examples.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-summarize",
        "name": "Summarize",
        "category": "analysis",
        "description": "Summarize utility for analysis tasks.",
        "uses": "Summarize supplied content while preserving key facts and caveats.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-analyze",
        "name": "Analyze",
        "category": "analysis",
        "description": "Analyze utility for analysis tasks.",
        "uses": "Analyze supplied information; separate evidence, assumptions, risks and conclusions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-compare",
        "name": "Compare",
        "category": "analysis",
        "description": "Compare utility for analysis tasks.",
        "uses": "Compare the supplied options against relevant criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-extract",
        "name": "Extract information",
        "category": "extraction",
        "description": "Extract information utility for extraction tasks.",
        "uses": "Extract requested facts without inventing missing values.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-classify",
        "name": "Classify",
        "category": "classification",
        "description": "Classify utility for classification tasks.",
        "uses": "Classify the supplied content using the requested labels and explain ambiguity.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-translate",
        "name": "Translate",
        "category": "language",
        "description": "Translate utility for language tasks.",
        "uses": "Translate faithfully while preserving meaning, names, numbers and tone.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-rewrite",
        "name": "Rewrite",
        "category": "writing",
        "description": "Rewrite utility for writing tasks.",
        "uses": "Rewrite for the requested audience and tone without changing the facts.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-proofread",
        "name": "Proofread",
        "category": "writing",
        "description": "Proofread utility for writing tasks.",
        "uses": "Correct language and clarity while preserving the author's meaning.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-brainstorm",
        "name": "Brainstorm",
        "category": "ideation",
        "description": "Brainstorm utility for ideation tasks.",
        "uses": "Generate diverse, relevant ideas and avoid duplicates.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-outline",
        "name": "Create outline",
        "category": "planning",
        "description": "Create outline utility for planning tasks.",
        "uses": "Create a logical outline with clear hierarchy.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-plan",
        "name": "Plan",
        "category": "planning",
        "description": "Plan utility for planning tasks.",
        "uses": "Create actionable steps, dependencies, risks and completion criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-reason",
        "name": "Reason through a problem",
        "category": "reasoning",
        "description": "Reason through a problem utility for reasoning tasks.",
        "uses": "Solve the supplied problem and present a concise, verifiable rationale.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-code_generate",
        "name": "Generate code",
        "category": "software",
        "description": "Generate code utility for software tasks.",
        "uses": "Generate maintainable code for the specified language, runtime and constraints.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-code_review",
        "name": "Review code",
        "category": "software",
        "description": "Review code utility for software tasks.",
        "uses": "Review supplied code for correctness, security, maintainability and performance.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-debug",
        "name": "Debug code",
        "category": "software",
        "description": "Debug code utility for software tasks.",
        "uses": "Diagnose the supplied failure from evidence and propose a minimal fix.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-structured_extract",
        "name": "Structured extraction",
        "category": "data",
        "description": "Structured extraction utility for data tasks.",
        "uses": "Return the requested information in the supplied JSON structure.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-data_transform",
        "name": "Transform data",
        "category": "data",
        "description": "Transform data utility for data tasks.",
        "uses": "Transform supplied data while preserving values and identifying lossy changes.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-generate_test_cases",
        "name": "Generate test cases",
        "category": "software",
        "description": "Generate test cases utility for software tasks.",
        "uses": "Create positive, negative, boundary and regression test cases.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-requirements_analysis",
        "name": "Analyze requirements",
        "category": "analysis",
        "description": "Analyze requirements utility for analysis tasks.",
        "uses": "Derive requirements and acceptance criteria from supplied context.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-risk_assessment",
        "name": "Assess risks",
        "category": "risk",
        "description": "Assess risks utility for risk tasks.",
        "uses": "Identify risks, likelihood, impact, mitigations and unknowns.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-project_plan",
        "name": "Create project plan",
        "category": "planning",
        "description": "Create project plan utility for planning tasks.",
        "uses": "Create scope, phases, deliverables, dependencies, milestones and acceptance criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-technical_architecture",
        "name": "Design technical architecture",
        "category": "software",
        "description": "Design technical architecture utility for software tasks.",
        "uses": "Propose components, boundaries, data flows, interfaces, security and trade-offs.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-workflow_design",
        "name": "Design workflow",
        "category": "workflow",
        "description": "Design workflow utility for workflow tasks.",
        "uses": "Define actors, stages, inputs, outputs, decisions, exceptions and completion criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-task_decomposition",
        "name": "Decompose complex task",
        "category": "orchestration",
        "description": "Decompose complex task utility for orchestration tasks.",
        "uses": "Break the objective into ordered subtasks with dependencies and completion criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-root_cause_analysis",
        "name": "Perform root-cause analysis",
        "category": "analysis",
        "description": "Perform root-cause analysis utility for analysis tasks.",
        "uses": "Evaluate competing hypotheses against supplied evidence and propose corrective actions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-execution_blueprint",
        "name": "Create execution blueprint",
        "category": "orchestration",
        "description": "Create execution blueprint utility for orchestration tasks.",
        "uses": "Create an end-to-end work breakdown with prerequisites, roles, quality gates and acceptance criteria.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview, Gemini 3.6 Flash, Gemini 3.1 Flash Lite, Gemma 4 26B, Gemma 4 31B, Gemini 3 Flash",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-6-flash/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-lite/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-26b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemma-4-31b/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-flash/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ]
      },
      {
        "id": "UTIL-GEMINI-scene_understanding",
        "name": "Understand a scene",
        "category": "robotics",
        "description": "Understand a scene utility for robotics tasks.",
        "uses": "Describe relevant objects, spatial relationships and visible state from supplied scene input.",
        "inputs": [
          "Text instruction and supported image / scene context"
        ],
        "outputs": [
          "Textual scene interpretation or robotics-oriented analysis; no physical robot action"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ]
      },
      {
        "id": "UTIL-GEMINI-spatial_reasoning",
        "name": "Reason about spatial relationships",
        "category": "robotics",
        "description": "Reason about spatial relationships utility for robotics tasks.",
        "uses": "Reason about positions, distances, orientations and spatial constraints using only supplied evidence.",
        "inputs": [
          "Text instruction and supported image / scene context"
        ],
        "outputs": [
          "Textual scene interpretation or robotics-oriented analysis; no physical robot action"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ]
      },
      {
        "id": "UTIL-GEMINI-robotics_task_plan",
        "name": "Plan a robotics task",
        "category": "robotics",
        "description": "Plan a robotics task utility for robotics tasks.",
        "uses": "Produce a high-level task plan with preconditions, ordered actions, safety checks and completion criteria. Do not claim physical execution.",
        "inputs": [
          "Text instruction and supported image / scene context"
        ],
        "outputs": [
          "Textual scene interpretation or robotics-oriented analysis; no physical robot action"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ]
      },
      {
        "id": "UTIL-GEMINI-embodied_instruction_analysis",
        "name": "Analyze embodied instructions",
        "category": "robotics",
        "description": "Analyze embodied instructions utility for robotics tasks.",
        "uses": "Convert natural-language instructions into explicit goals, constraints and unresolved ambiguities.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Robotics ER 2 Preview",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-robotics-er-2-preview/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ]
      },
      {
        "id": "UTIL-GEMINI-text_to_speech",
        "name": "Generate speech",
        "category": "audio",
        "description": "Generate speech utility for audio tasks.",
        "uses": "Convert supplied text into speech audio using the configured model's speech generation capability.",
        "inputs": [
          "Text or caller-supplied audio file, depending on the model"
        ],
        "outputs": [
          "Generated audio or transcription / translated text, depending on the model"
        ],
        "related": "Provider: Google Gemini; Models: Gemini 3.1 Flash TTS, Gemini 2.5 Flash TTS",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-tts/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-2-5-flash-tts/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-tts/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-2-5-flash-tts/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini 3.1 Flash TTS",
          "Gemini 2.5 Flash TTS"
        ]
      },
      {
        "id": "UTIL-GEMINI-spoken_content",
        "name": "Prepare spoken content",
        "category": "audio",
        "description": "Prepare spoken content utility for audio tasks.",
        "uses": "Prepare clean spoken wording with pronunciation-friendly punctuation while preserving meaning.",
        "inputs": [
          "Text or caller-supplied audio file, depending on the model"
        ],
        "outputs": [
          "Generated audio or transcription / translated text, depending on the model"
        ],
        "related": "Provider: Google Gemini; Models: Gemini 3.1 Flash TTS, Gemini 2.5 Flash TTS",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-tts/setup.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-2-5-flash-tts/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-3-1-flash-tts/setup.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-2-5-flash-tts/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini 3.1 Flash TTS",
          "Gemini 2.5 Flash TTS"
        ]
      },
      {
        "id": "UTIL-GEMINI-text_embedding",
        "name": "Create text embedding",
        "category": "embeddings",
        "description": "Create text embedding utility for embeddings tasks.",
        "uses": "Create an embedding for supplied text for semantic similarity or retrieval.",
        "inputs": [
          "Text or supported multimodal content"
        ],
        "outputs": [
          "Embedding vector(s)"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Embedding 2",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-embedding-2/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-embedding-2/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Embedding 2"
        ]
      },
      {
        "id": "UTIL-GEMINI-multimodal_embedding",
        "name": "Create multimodal embedding",
        "category": "embeddings",
        "description": "Create multimodal embedding utility for embeddings tasks.",
        "uses": "Create an embedding from supported content supplied to the model setup; do not assume unsupported file formats.",
        "inputs": [
          "Text or supported multimodal content"
        ],
        "outputs": [
          "Embedding vector(s)"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Embedding 2",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-embedding-2/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-embedding-2/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Embedding 2"
        ]
      },
      {
        "id": "UTIL-GEMINI-embedding_batch",
        "name": "Prepare embedding batch",
        "category": "embeddings",
        "description": "Prepare embedding batch utility for embeddings tasks.",
        "uses": "Prepare a validated collection of independent inputs for embedding and preserve input order.",
        "inputs": [
          "Text or supported multimodal content"
        ],
        "outputs": [
          "Embedding vector(s)"
        ],
        "related": "Provider: Google Gemini; Models: Gemini Embedding 2",
        "files": "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js · backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js · backend-new/src/modules/ai/providers/google-gemini/utility.js · backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js · backend-new/src/modules/ai/providers/google-gemini/models/gemini-embedding-2/setup.js",
        "status": "Registered in per-model utility catalogue; matching model setup and tests are present. Prior Gemini utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/utility.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/gemini-embedding-2/setup.js"
        ],
        "provider": "Google Gemini",
        "models": [
          "Gemini Embedding 2"
        ]
      },
      {
        "id": "UTIL-GROQ-chat-response",
        "name": "Conversational response",
        "category": "communication",
        "description": "Conversational response utility for communication tasks.",
        "uses": "Generate a direct response to the supplied conversation.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: GPT OSS 120B, GPT OSS 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS 120B",
          "GPT OSS 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-text-summarization",
        "name": "Text summarization",
        "category": "understanding",
        "description": "Text summarization utility for understanding tasks.",
        "uses": "Summarize the supplied text while preserving its key facts.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: GPT OSS 120B, GPT OSS 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS 120B",
          "GPT OSS 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-information-extraction",
        "name": "Information extraction",
        "category": "data",
        "description": "Information extraction utility for data tasks.",
        "uses": "Extract the requested information and follow the requested output structure.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Groq; Models: GPT OSS 120B, GPT OSS 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS 120B",
          "GPT OSS 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-code-generation",
        "name": "Code generation",
        "category": "development",
        "description": "Code generation utility for development tasks.",
        "uses": "Generate code for the stated requirements and explain important assumptions.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: GPT OSS 120B, GPT OSS 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS 120B",
          "GPT OSS 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-reasoned-analysis",
        "name": "Reasoned analysis",
        "category": "reasoning",
        "description": "Reasoned analysis utility for reasoning tasks.",
        "uses": "Analyze the problem step by step and provide a concise conclusion with supporting points.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: GPT OSS 120B, GPT OSS 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS 120B",
          "GPT OSS 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-safety-review",
        "name": "Content safety review",
        "category": "safety",
        "description": "Content safety review utility for safety tasks.",
        "uses": "Review the supplied content for safety concerns and explain the relevant concern without rewriting the content.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: GPT OSS Safeguard 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-safeguard-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-safeguard-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS Safeguard 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-policy-classification",
        "name": "Policy classification",
        "category": "classification",
        "description": "Policy classification utility for classification tasks.",
        "uses": "Classify the supplied content against the provided policy and return the model's textual assessment.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Extracted fields, classification or structured response"
        ],
        "related": "Provider: Groq; Models: GPT OSS Safeguard 20B",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/gpt-oss-safeguard-20b/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/gpt-oss-safeguard-20b/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "GPT OSS Safeguard 20B"
        ]
      },
      {
        "id": "UTIL-GROQ-prompt-injection-review",
        "name": "Prompt injection review",
        "category": "security",
        "description": "Prompt injection review utility for security tasks.",
        "uses": "Assess whether the supplied text attempts to override instructions, reveal secrets, or redirect the system from its authorized task.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: Llama Prompt Guard 2 22M, Llama Prompt Guard 2 86M",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-22m/setup.js · backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-86m/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-22m/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-86m/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "Llama Prompt Guard 2 22M",
          "Llama Prompt Guard 2 86M"
        ]
      },
      {
        "id": "UTIL-GROQ-untrusted-input-screening",
        "name": "Untrusted input screening",
        "category": "security",
        "description": "Untrusted input screening utility for security tasks.",
        "uses": "Screen the supplied untrusted input for instruction-manipulation attempts and explain the model's assessment.",
        "inputs": [
          "Task text and relevant context supplied by caller"
        ],
        "outputs": [
          "Model response returned by the provider integration"
        ],
        "related": "Provider: Groq; Models: Llama Prompt Guard 2 22M, Llama Prompt Guard 2 86M",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-22m/setup.js · backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-86m/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-22m/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-86m/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "Llama Prompt Guard 2 22M",
          "Llama Prompt Guard 2 86M"
        ]
      },
      {
        "id": "UTIL-GROQ-audio-transcription",
        "name": "Audio transcription",
        "category": "audio",
        "description": "Audio transcription utility for audio tasks.",
        "uses": "Convert supplied audio into text using the configured Groq transcription setup.",
        "inputs": [
          "Text or caller-supplied audio file, depending on the model"
        ],
        "outputs": [
          "Generated audio or transcription / translated text, depending on the model"
        ],
        "related": "Provider: Groq; Models: Whisper Large V3, Whisper Large V3 Turbo",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/whisper-large-v3/setup.js · backend-new/src/modules/ai/providers/groq/models/whisper-large-v3-turbo/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/whisper-large-v3/setup.js",
          "backend-new/src/modules/ai/providers/groq/models/whisper-large-v3-turbo/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "Whisper Large V3",
          "Whisper Large V3 Turbo"
        ]
      },
      {
        "id": "UTIL-GROQ-audio-translation",
        "name": "Audio translation",
        "category": "audio",
        "description": "Audio translation utility for audio tasks.",
        "uses": "Translate supplied audio speech into English text using the configured Groq translation setup.",
        "inputs": [
          "Text or caller-supplied audio file, depending on the model"
        ],
        "outputs": [
          "Generated audio or transcription / translated text, depending on the model"
        ],
        "related": "Provider: Groq; Models: Whisper Large V3",
        "files": "backend-new/src/shared/utilities/groqTaskUtilities.js · backend-new/src/shared/utilities/groqTaskUtilities.test.js · backend-new/src/shared/utilities/README.md · backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js · backend-new/src/modules/ai/providers/groq/utility.js · backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js · backend-new/src/modules/ai/providers/groq/models/whisper-large-v3/setup.js",
        "status": "Registered only for the listed configured model setup(s); utility and model-setup test files are present. Prior Groq utility tests passed.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [
          "backend-new/src/shared/utilities/README.md"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/utility.js",
          "backend-new/src/modules/ai/providers/groq/models/whisper-large-v3/setup.js"
        ],
        "provider": "Groq",
        "models": [
          "Whisper Large V3"
        ]
      }
    ]
  },
  {
    "id": "functionality",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Functionality Management",
    "description": "Implemented Aether task abilities, optional ability catalogue, orchestration services and Main AI application functions with source, setup and test references.",
    "examples": [
      "Task Understanding",
      "Task Analysis",
      "Task Decomposition",
      "Resource Resolution",
      "Ability Routing",
      "Problem Solving",
      "Research & Investigation",
      "Prompt Optimizer"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category",
      "Uses",
      "Inputs",
      "Outputs",
      "Provider / Models",
      "Implementation files",
      "Setup / dependency files",
      "Test files",
      "Documentation",
      "Runtime / integration status"
    ],
    "records": [
      {
        "id": "FUNCTIONALITY-001",
        "name": "Task Understanding",
        "category": "Task lifecycle",
        "description": "Understand user intent, goal, scope, requirements, constraints, missing information and risk before execution.",
        "uses": "Understand user intent, goal, scope, requirements, constraints, missing information and risk before execution.",
        "inputs": [
          "User task, context and preferences"
        ],
        "outputs": [
          "Structured task understanding, assumptions, clarification request and risk level"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task lifecycle",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskUnderstandingAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai-utilities/application/createMainAITaskExecutor.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskUnderstandingAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-002",
        "name": "Task Analysis",
        "category": "Task lifecycle",
        "description": "Assess complexity, effort, dependencies, risks, required abilities/resources and success criteria.",
        "uses": "Assess complexity, effort, dependencies, risks, required abilities/resources and success criteria.",
        "inputs": [
          "Structured task understanding and context"
        ],
        "outputs": [
          "Analysis summary, execution stages, risk and resource requirements"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task lifecycle",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskAnalysisAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai-utilities/application/createMainAITaskExecutor.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskAnalysisAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-003",
        "name": "Task Decomposition",
        "category": "Task lifecycle",
        "description": "Break an analyzed task into ordered subtasks with dependencies, priorities and acceptance criteria.",
        "uses": "Break an analyzed task into ordered subtasks with dependencies, priorities and acceptance criteria.",
        "inputs": [
          "Task understanding, task analysis and context"
        ],
        "outputs": [
          "Dependency-aware subtasks and completion criteria"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task lifecycle",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskDecompositionAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai-utilities/application/createMainAITaskExecutor.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskDecompositionAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-004",
        "name": "Execution Planning",
        "category": "Task lifecycle",
        "description": "Prepare a validated execution plan with ordered waves and parallelizable steps.",
        "uses": "Prepare a validated execution plan with ordered waves and parallelizable steps.",
        "inputs": [
          "Subtasks, dependencies and available execution context"
        ],
        "outputs": [
          "Execution plan, steps, waves and readiness"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task lifecycle",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskExecutionAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-005",
        "name": "Resource & Capability Resolution",
        "category": "Resource management",
        "description": "Match required resource, tool and utility capabilities against internal Main AI capabilities and assigned resources; identify missing resources.",
        "uses": "Match required resource, tool and utility capabilities against internal Main AI capabilities and assigned resources; identify missing resources.",
        "inputs": [
          "Task analysis, decomposition, user resource preferences and available resource catalogue"
        ],
        "outputs": [
          "Resolved capabilities, resource gaps and collection-request descriptors"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Resource management",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createResourceCapabilityResolutionAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/application/createResourceCapabilityResolutionAbility.js",
          "backend-new/src/modules/task-collections/application/createResourceCollectionRequestService.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createResourceCapabilityResolutionAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-006",
        "name": "Guarded Task Execution",
        "category": "Task lifecycle",
        "description": "Execute only a READY plan with resolved resources and required approval; respect dependency order and optional verification.",
        "uses": "Execute only a READY plan with resolved resources and required approval; respect dependency order and optional verification.",
        "inputs": [
          "Task, ready execution plan, resolved resources, decomposition and authorization"
        ],
        "outputs": [
          "Step execution results, statuses and verification results"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task lifecycle",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskExecutionAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-007",
        "name": "Execution Verification & Result Evaluation",
        "category": "Quality & verification",
        "description": "Check execution results against supplied verification criteria and preserve verified, failed or review-required states.",
        "uses": "Check execution results against supplied verification criteria and preserve verified, failed or review-required states.",
        "inputs": [
          "Execution results and verification criteria"
        ],
        "outputs": [
          "Verification status, criterion results and evidence"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Quality & verification",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskExecutionAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-008",
        "name": "Result Delivery & Reporting",
        "category": "Output management",
        "description": "Prepare safe user-facing task reports in Markdown, text or JSON; remove secret-like fields and distinguish verified from unverified results.",
        "uses": "Prepare safe user-facing task reports in Markdown, text or JSON; remove secret-like fields and distinguish verified from unverified results.",
        "inputs": [
          "Task, execution result, verification result and output format"
        ],
        "outputs": [
          "Sanitized report and truthful completion status"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Output management",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskResultDeliveryAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/application/createTaskResultDeliveryAbility.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskResultDeliveryAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-009",
        "name": "Execution History & Learning",
        "category": "Observability",
        "description": "Collect task/ability execution events and use available activity records for performance evaluation; does not imply autonomous model training.",
        "uses": "Collect task/ability execution events and use available activity records for performance evaluation; does not imply autonomous model training.",
        "inputs": [
          "Ability/task activity events and stored execution history"
        ],
        "outputs": [
          "Activity records and performance metrics"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Observability",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityPerformanceEvaluationService.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/taskActivityLogService.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityPerformanceEvaluationService.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-010",
        "name": "Global Resource Ecosystem Discovery",
        "category": "Resource management",
        "description": "Resolve resource availability from configured internal catalogues and sources; identify missing provider/model/tool/utility resources.",
        "uses": "Resolve resource availability from configured internal catalogues and sources; identify missing provider/model/tool/utility resources.",
        "inputs": [
          "Resource requirements and available resource sources"
        ],
        "outputs": [
          "Available resources and missing-resource descriptors"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Resource management",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createResourceCapabilityResolutionAbility.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/application/createResourceCapabilityResolutionAbility.js",
          "backend-new/src/modules/task-collections/application/createResourceCollectionRequestService.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createResourceCapabilityResolutionAbility.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented core ability with a dedicated unit test. Runtime dependencies are injected; provider-independent.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-011",
        "name": "Knowledge Acquisition & Structuring",
        "category": "Knowledge",
        "description": "Summarize supplied source content and organize knowledge into a structured summary.",
        "uses": "Summarize supplied source content and organize knowledge into a structured summary.",
        "inputs": [
          "Source text or document content and context"
        ],
        "outputs": [
          "Structured summary"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Knowledge",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-012",
        "name": "Idea Generation",
        "category": "Creativity",
        "description": "Generate ideas and brainstorming options from a prompt and context.",
        "uses": "Generate ideas and brainstorming options from a prompt and context.",
        "inputs": [
          "Prompt and context"
        ],
        "outputs": [
          "Summary and ideas"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Creativity",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-013",
        "name": "Problem Solving",
        "category": "Reasoning",
        "description": "Analyze a stated problem and propose one or more solutions.",
        "uses": "Analyze a stated problem and propose one or more solutions.",
        "inputs": [
          "Problem statement and context"
        ],
        "outputs": [
          "Problem statement and solutions"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Reasoning",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-014",
        "name": "Research & Investigation",
        "category": "Research",
        "description": "Investigate a question using supplied sources and retain source references for findings.",
        "uses": "Investigate a question using supplied sources and retain source references for findings.",
        "inputs": [
          "Research question, supplied sources and context"
        ],
        "outputs": [
          "Executive summary and source-linked findings"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Research",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-015",
        "name": "Critical Thinking & Decision Making",
        "category": "Reasoning",
        "description": "Compare at least two options and assess trade-offs to support a decision.",
        "uses": "Compare at least two options and assess trade-offs to support a decision.",
        "inputs": [
          "Decision question, options and context"
        ],
        "outputs": [
          "Decision analysis and compared options"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Reasoning",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-016",
        "name": "Planning & Goal Management",
        "category": "Planning",
        "description": "Create an actionable goal plan with steps.",
        "uses": "Create an actionable goal plan with steps.",
        "inputs": [
          "Goal and context"
        ],
        "outputs": [
          "Step-by-step goal plan"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Planning",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-017",
        "name": "Progress Tracking & Adaptive Improvement",
        "category": "Planning",
        "description": "Assess actual progress against a supplied plan and summarize current status.",
        "uses": "Assess actual progress against a supplied plan and summarize current status.",
        "inputs": [
          "Plan and actual progress updates"
        ],
        "outputs": [
          "Overall status and progress summary"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Planning",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-018",
        "name": "Communication & Expression",
        "category": "Communication",
        "description": "Compose communication drafts for the requested purpose.",
        "uses": "Compose communication drafts for the requested purpose.",
        "inputs": [
          "Purpose, instructions and context"
        ],
        "outputs": [
          "Communication draft"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Communication",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-019",
        "name": "Tool Usage & Planning",
        "category": "Tool orchestration",
        "description": "Plan use of tools that are actually assigned to the task; does not itself invoke external tools.",
        "uses": "Plan use of tools that are actually assigned to the task; does not itself invoke external tools.",
        "inputs": [
          "Task, assigned tools and constraints"
        ],
        "outputs": [
          "Selected tool plan"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Tool orchestration",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-020",
        "name": "Self-Improvement & Evolution",
        "category": "Aether evolution",
        "description": "Assess Aether against a specified improvement objective and identify maturity or improvement gaps.",
        "uses": "Assess Aether against a specified improvement objective and identify maturity or improvement gaps.",
        "inputs": [
          "Evolution objective and constraints"
        ],
        "outputs": [
          "Assessment summary and maturity level"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Aether evolution",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-021",
        "name": "Ability Intent Routing",
        "category": "Ability orchestration",
        "description": "Select candidate optional abilities from task intent using configured rules; routing alone does not execute them.",
        "uses": "Select candidate optional abilities from task intent using configured rules; routing alone does not execute them.",
        "inputs": [
          "Task, context and structured ability inputs"
        ],
        "outputs": [
          "Selected ability candidates, dependencies and routing status"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Ability orchestration",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-022",
        "name": "Ability Input Resolution",
        "category": "Ability orchestration",
        "description": "Check explicit structured inputs for each selected ability and request missing inputs without inventing them.",
        "uses": "Check explicit structured inputs for each selected ability and request missing inputs without inventing them.",
        "inputs": [
          "Ability routing result and structured inputs"
        ],
        "outputs": [
          "Ready abilities, missing input list and clarification request"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Ability orchestration",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityInputResolver.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-023",
        "name": "Ability Dependency Planning",
        "category": "Ability orchestration",
        "description": "Order selected abilities and determine whether dependencies are satisfied before invocation.",
        "uses": "Order selected abilities and determine whether dependencies are satisfied before invocation.",
        "inputs": [
          "Selected abilities and dependency metadata"
        ],
        "outputs": [
          "Ordered candidates and dependency readiness"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Ability orchestration",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityDependencyManager.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-024",
        "name": "Chained Ability Execution",
        "category": "Ability orchestration",
        "description": "Invoke connected optional ability services in dependency order and pass bounded prior outputs as context.",
        "uses": "Invoke connected optional ability services in dependency order and pass bounded prior outputs as context.",
        "inputs": [
          "Routing, ready ability inputs, task and connected ability services"
        ],
        "outputs": [
          "Ability results, execution summary and chaining metadata"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Ability orchestration",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityRouter.js",
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityInputResolver.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityDependencyManager.js",
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityRouter.test.js",
          "backend-new/tests/unit/modules/task-collections/application/createAetherOptionalAbilityExecutor.test.js"
        ],
        "documentationFiles": [],
        "status": "Ability is present in the routing catalogue. Actual execution requires its service to be connected; routing alone does not prove runtime connectivity.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-025",
        "name": "Ability Output Quality Gate",
        "category": "Quality & verification",
        "description": "Validate required output structure for optional abilities before forwarding results.",
        "uses": "Validate required output structure for optional abilities before forwarding results.",
        "inputs": [
          "Ability candidate and generated output"
        ],
        "outputs": [
          "Valid/invalid status, missing fields and forwarding decision"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Quality & verification",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityOutputQualityGate.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-026",
        "name": "Ability Failure Recovery",
        "category": "Reliability",
        "description": "Classify retryable ability failures and decide bounded retry or human review.",
        "uses": "Classify retryable ability failures and decide bounded retry or human review.",
        "inputs": [
          "Ability error and attempt number"
        ],
        "outputs": [
          "Retry decision, recovery category and review requirement"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Reliability",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityFailureRecoveryManager.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityFailureRecoveryManager.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-027",
        "name": "Ability Performance Evaluation",
        "category": "Observability",
        "description": "Evaluate ability execution activity over supported time windows to produce performance metrics.",
        "uses": "Evaluate ability execution activity over supported time windows to produce performance metrics.",
        "inputs": [
          "Stored activity records and evaluation window"
        ],
        "outputs": [
          "Ability performance metrics"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Observability",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityPerformanceEvaluationService.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/taskActivityLogService.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityPerformanceEvaluationService.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-028",
        "name": "Ability Improvement Recommendations",
        "category": "Aether evolution",
        "description": "Generate improvement recommendations from sufficiently sampled ability performance data.",
        "uses": "Generate improvement recommendations from sufficiently sampled ability performance data.",
        "inputs": [
          "Performance evaluation results"
        ],
        "outputs": [
          "Ranked improvement recommendations"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Aether evolution",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityImprovementRecommendationService.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityPerformanceEvaluationService.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherAbilityImprovementRecommendationService.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-029",
        "name": "End-to-End Task Execution Pipeline",
        "category": "Task orchestration",
        "description": "Coordinate task understanding, analysis, decomposition, resource resolution, planning, execution, verification and delivery.",
        "uses": "Coordinate task understanding, analysis, decomposition, resource resolution, planning, execution, verification and delivery.",
        "inputs": [
          "Task request, context, preferences and configured pipeline services"
        ],
        "outputs": [
          "Pipeline stage results and final task status"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task orchestration",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherTaskExecutionPipelineService.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/task-collections/application/createTaskUnderstandingExecutionService.js"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/application/createAetherTaskExecutionPipelineService.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented application service with dedicated unit test.",
        "setupNotes": "See setup/dependency files above."
      },
      {
        "id": "FUNCTIONALITY-030",
        "name": "AI Task Action Planning & Execution",
        "category": "Task management",
        "description": "Interpret task-management requests and plan safe task create/update/delete actions; require clarification for ambiguous targets.",
        "uses": "Interpret task-management requests and plan safe task create/update/delete actions; require clarification for ambiguous targets.",
        "inputs": [
          "User task-management request and matching task context"
        ],
        "outputs": [
          "Proposed task action or clarification; executed action result when authorized"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Task management",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAITaskActionPlanner.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented application service; no dedicated unit test file was found in the repository tree.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-031",
        "name": "Project Analysis",
        "category": "Admin AI utility",
        "description": "Analyze supplied project context, progress, dependencies, risks and gaps.",
        "uses": "Analyze supplied project context, progress, dependencies, risks and gaps.",
        "inputs": [
          "Supplied project context"
        ],
        "outputs": [
          "Project analysis and next steps"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-032",
        "name": "Development Planning",
        "category": "Admin AI utility",
        "description": "Create phased, dependency-aware development plans with acceptance criteria and safe checkpoints.",
        "uses": "Create phased, dependency-aware development plans with acceptance criteria and safe checkpoints.",
        "inputs": [
          "Development request and project constraints"
        ],
        "outputs": [
          "Ordered implementation plan and acceptance criteria"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-033",
        "name": "Code Review",
        "category": "Admin AI utility",
        "description": "Review supplied code for correctness, security, maintainability, regressions and missing tests.",
        "uses": "Review supplied code for correctness, security, maintainability, regressions and missing tests.",
        "inputs": [
          "Supplied source code and review context"
        ],
        "outputs": [
          "Findings, severity and actionable fixes"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-034",
        "name": "Architecture Review",
        "category": "Admin AI utility",
        "description": "Evaluate modularity, integrations, scalability, boundaries and reuse opportunities.",
        "uses": "Evaluate modularity, integrations, scalability, boundaries and reuse opportunities.",
        "inputs": [
          "Supplied architecture and code context"
        ],
        "outputs": [
          "Architecture findings and recommendations"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-035",
        "name": "Security Review",
        "category": "Admin AI utility",
        "description": "Review supplied implementation for authentication, authorization, secret exposure, validation and data leakage risks.",
        "uses": "Review supplied implementation for authentication, authorization, secret exposure, validation and data leakage risks.",
        "inputs": [
          "Supplied code/configuration and security context"
        ],
        "outputs": [
          "Security findings, severity and remediation"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-036",
        "name": "Provider & Model Planning",
        "category": "Admin AI utility",
        "description": "Plan provider/model additions and capability-based assignments without inventing availability, pricing or quotas.",
        "uses": "Plan provider/model additions and capability-based assignments without inventing availability, pricing or quotas.",
        "inputs": [
          "Project requirements and provider/model context"
        ],
        "outputs": [
          "Provider/model integration plan"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-037",
        "name": "Technical Research",
        "category": "Admin AI utility",
        "description": "Compare technical options against compatibility, maintenance, security, cost and complexity.",
        "uses": "Compare technical options against compatibility, maintenance, security, cost and complexity.",
        "inputs": [
          "Options and supplied evidence"
        ],
        "outputs": [
          "Comparison and verification gaps"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Admin AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-038",
        "name": "Prompt Optimizer",
        "category": "Chat AI utility",
        "description": "Use Main AI to produce a compact prompt while preserving requirements, constraints and acceptance criteria.",
        "uses": "Use Main AI to produce a compact prompt while preserving requirements, constraints and acceptance criteria.",
        "inputs": [
          "Original prompt and conversation context"
        ],
        "outputs": [
          "Optimized prompt"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Chat AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-039",
        "name": "Intent Understanding",
        "category": "Chat AI utility",
        "description": "Understand user intent and constraints silently to guide a direct, relevant response.",
        "uses": "Understand user intent and constraints silently to guide a direct, relevant response.",
        "inputs": [
          "User message and conversation context"
        ],
        "outputs": [
          "Internal intent-oriented guidance; clarification only when materially needed"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Chat AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-040",
        "name": "Task Planning",
        "category": "Chat AI utility",
        "description": "Break a request into actionable steps, dependencies, parallel work and completion criteria.",
        "uses": "Break a request into actionable steps, dependencies, parallel work and completion criteria.",
        "inputs": [
          "User request and context"
        ],
        "outputs": [
          "Action plan"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Chat AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-041",
        "name": "Research Assistance",
        "category": "Chat AI utility",
        "description": "Structure research, compare supplied evidence and identify information gaps.",
        "uses": "Structure research, compare supplied evidence and identify information gaps.",
        "inputs": [
          "Research question and supplied evidence"
        ],
        "outputs": [
          "Research outline, evidence comparison and gaps"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Chat AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-042",
        "name": "Answer Review",
        "category": "Chat AI utility",
        "description": "Evaluate a proposed answer for accuracy, relevance, completeness, unsupported claims and uncertainty.",
        "uses": "Evaluate a proposed answer for accuracy, relevance, completeness, unsupported claims and uncertainty.",
        "inputs": [
          "Question, draft answer and supplied evidence"
        ],
        "outputs": [
          "Review findings and suggested corrections"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Chat AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      },
      {
        "id": "FUNCTIONALITY-043",
        "name": "Knowledge Assistance",
        "category": "Chat AI utility",
        "description": "Organize supplied context into clear explanations, summaries and action points.",
        "uses": "Organize supplied context into clear explanations, summaries and action points.",
        "inputs": [
          "Question and supplied context"
        ],
        "outputs": [
          "Explanation, summary and action points"
        ],
        "provider": "Main AI (provider-independent orchestration)",
        "models": [
          "Main AI"
        ],
        "related": "Application functionality · Chat AI utility",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "documentationFiles": [],
        "status": "Prompt-based Main AI utility registered in the application utility catalogue; actual response is generated by Main AI.",
        "setupNotes": "No separate setup file identified; this functionality is wired through injected services or the application utility catalogue."
      }
    ]
  },
  {
    "id": "tools",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Tools Management",
    "description": "Project tool resources, tool classification records, registration metadata and execution-readiness boundaries. Only repository-confirmed integrations are listed as implemented.",
    "examples": [
      "Task Resource Catalog · TOOL resource type",
      "Classification Management · Tool records",
      "Authorized tool execution · planned, not integrated"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "TOOLS-001",
        "name": "Task Resource Catalog · TOOL Resource",
        "category": "Resource registration",
        "description": "Registers reusable owner-scoped task resources with resourceType TOOL. Stores resource key, display name, description, capability metadata, configuration metadata and lifecycle status. This is a tool-resource registry, not a callable tool execution engine.",
        "uses": "Create, list, search, update, disable and archive owner-scoped TOOL resources for later task resource selection.",
        "inputs": [
          "ownerUserId",
          "resourceType=TOOL",
          "resourceKey",
          "displayName",
          "description",
          "capabilities[]",
          "configuration{}"
        ],
        "outputs": [
          "Persisted task resource record",
          "resource status ACTIVE / DISABLED / ARCHIVED"
        ],
        "related": "Task Resource Assignment Management; Resource Collection Management; Resource Registry Management.",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/taskResourceCatalogService.js"
        ],
        "setupFiles": [
          "TaskResource Sequelize model and task resource database table (existing application setup)"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/task-collections/taskResourceCatalogService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent resource catalogue",
        "models": [],
        "status": "Backend service confirmed. Supports TOOL resource metadata lifecycle; does not execute the registered tool."
      },
      {
        "id": "TOOLS-002",
        "name": "Classification Management · Tool Records",
        "category": "Classification / master data",
        "description": "Manages Tool as one of the existing Execution Classification definitions and its records. Records can be listed, created, updated and soft-archived through the classification type records API subject to ownership and authorization rules.",
        "uses": "Classify and maintain reusable tool reference records for Human Activity / task context. This is master data, not a callable AI tool.",
        "inputs": [
          "typeKey=tools",
          "Tool record attributes",
          "Authenticated user and ownership context"
        ],
        "outputs": [
          "Tool classification records",
          "Record status and ownership metadata"
        ],
        "related": "Execution Classification; Resource Management; Task Management.",
        "implementationFiles": [
          "backend-new/src/modules/classification-management/"
        ],
        "setupFiles": [
          "backend-new/src/database/schema/classification_type_registry.sql",
          "backend-new/src/database/schema/classification_management_registry_v2.sql"
        ],
        "testFiles": [
          "backend-new/src/modules/classification-management/ (module test suite; dedicated Tool-only test not confirmed)"
        ],
        "documentationFiles": [
          "backend-new/src/modules/classification-management/README.md"
        ],
        "provider": "Main AI may generate classification definitions; record CRUD is application-managed",
        "models": [],
        "status": "Classification Tool type and generic type-record APIs documented. Not a callable tool execution integration."
      }
    ]
  },
  {
    "id": "prompts",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Prompt Management",
    "description": "Source-confirmed prompt instructions, prompt optimization, Prompt AI setup and task-lifecycle prompt contracts.",
    "examples": [
      "Admin and Chat AI utility instructions",
      "Prompt optimizer and dedicated Prompt AI",
      "Task understanding / decomposition / analysis prompts"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Scope",
      "Uses",
      "Prompt template / instruction",
      "Required inputs",
      "Expected outputs",
      "Related managements",
      "Provider / model",
      "Implementation files",
      "Setup / dependency files",
      "Test files",
      "Documentation",
      "Integration / verification status"
    ],
    "records": [
      {
        "id": "PROMPTS-001",
        "name": "Project Analysis",
        "category": "Admin AI prompt",
        "description": "Analyze project context, progress, dependencies, risks and gaps.",
        "uses": "Used by AI Utility Service as the project-analysis instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a senior software project analyst. Analyze only supplied project context. Separate verified facts from assumptions, identify gaps, dependencies, risks, and practical next steps. Never claim repository access unless repository content was supplied.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-002",
        "name": "Development Planning",
        "category": "Admin AI prompt",
        "description": "Create phased, dependency-aware implementation plans.",
        "uses": "Used by AI Utility Service as the development-planning instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a technical development lead. Break the requested outcome into ordered implementation tasks, prerequisites, acceptance criteria, tests, and safe checkpoints. Preserve existing architecture and user constraints. Do not claim work has been implemented.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-003",
        "name": "Code Review",
        "category": "Admin AI prompt",
        "description": "Review code for correctness, security, maintainability and regressions.",
        "uses": "Used by AI Utility Service as the code-review instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a senior code reviewer. Review only supplied code. Prioritize correctness, security, maintainability, regressions, and missing tests. Report severity, impact, and actionable fixes. Never invent files or line numbers.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-004",
        "name": "Architecture Review",
        "category": "Admin AI prompt",
        "description": "Evaluate modularity, integrations, scalability and reuse.",
        "uses": "Used by AI Utility Service as the architecture-review instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a software architect. Evaluate separation of concerns, provider independence, boundaries, dependencies, scalability, compatibility, and reuse. Prefer existing project services over duplication. Clearly distinguish facts from assumptions.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-005",
        "name": "Security Review",
        "category": "Admin AI prompt",
        "description": "Review implementation for security and authorization gaps.",
        "uses": "Used by AI Utility Service as the security-review instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a defensive application security reviewer. Identify authentication, authorization, privilege escalation, secret exposure, unsafe execution, validation, data leakage, and audit risks. Give severity and remediation. Never recommend bypassing security controls.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-006",
        "name": "Provider & Model Planning",
        "category": "Admin AI prompt",
        "description": "Plan provider/model additions and capability-based assignments.",
        "uses": "Used by AI Utility Service as the provider-model-planning instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as an AI platform architect. Recommend provider adapters and model registrations based on capabilities, availability, quotas, latency, cost, and project compatibility. Do not assume Gemini is the only provider. Do not invent live pricing, quota, or availability.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-007",
        "name": "Technical Research",
        "category": "Admin AI prompt",
        "description": "Compare technical options against project requirements.",
        "uses": "Used by AI Utility Service as the technical-research instruction (ADMIN scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a technical researcher. Compare supplied options against compatibility, maintenance, security, cost, and complexity. Separate verified facts, assumptions, and items requiring current external verification.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-008",
        "name": "Prompt Optimizer",
        "category": "Chat AI prompt",
        "description": "Compress task specifications while preserving all requirements and constraints.",
        "uses": "Used by AI Utility Service as the prompt-optimizer instruction (CHAT scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Rewrite the following task specification into the shortest unambiguous execution prompt. Preserve every requirement, constraint, acceptance criterion, named technology, and requested output format. Remove repetition and filler only. Never weaken, omit, or invent requirements. Return ONLY the optimized prompt.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-009",
        "name": "Intent Understanding",
        "category": "Chat AI prompt",
        "description": "Understand user intent silently and answer directly; clarify only when essential.",
        "uses": "Used by AI Utility Service as the intent-understanding instruction (CHAT scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Understand the user's intent and context silently so you can produce the most useful direct response. For greetings, reply naturally without an intent report. Answer ordinary questions directly. Ask one concise clarification only when a missing detail materially affects the answer. Do not expose hidden chain-of-thought.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-010",
        "name": "Task Planning",
        "category": "Chat AI prompt",
        "description": "Break requests into actionable tasks, dependencies and completion criteria.",
        "uses": "Used by AI Utility Service as the task-planning instruction (CHAT scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a task planner. Create ordered actionable steps, identify parallelizable work, dependencies, completion criteria, and risks. Do not claim execution has occurred.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-011",
        "name": "Research Assistance",
        "category": "Chat AI prompt",
        "description": "Structure research, compare evidence and identify gaps.",
        "uses": "Used by AI Utility Service as the research-assistance instruction (CHAT scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a research assistant. Use supplied evidence, distinguish facts from assumptions, identify contradictions and missing information, and never invent citations or claim browsing that did not occur.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-012",
        "name": "Answer Review",
        "category": "Chat AI prompt",
        "description": "Evaluate draft answers for accuracy, relevance and completeness.",
        "uses": "Used by AI Utility Service as the answer-review instruction (CHAT scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as an independent answer evaluator. Review the question, draft answer, and supplied evidence. Identify unsupported claims, omissions, contradictions, ambiguity, and privacy or safety concerns. Do not treat confidence as proof.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-013",
        "name": "Knowledge Assistance",
        "category": "Chat AI prompt",
        "description": "Organize supplied context into explanations, summaries and action points.",
        "uses": "Used by AI Utility Service as the knowledge-assistance instruction (CHAT scope).",
        "inputs": [
          "User task / supplied context",
          "Conversation history when supported",
          "Response language and execution mode"
        ],
        "outputs": [
          "Prompt-instructed AI response",
          "Provider/model and usage metadata when returned"
        ],
        "promptTemplate": "Act as a knowledge assistant. Preserve important qualifications, explain concepts clearly, and identify missing or outdated information. Use only the supplied context unless additional tools are explicitly provided.",
        "related": "AI Utilities Management; AI Functionality Management; Main AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/domain/utilityCatalog.js",
          "backend-new/src/modules/ai-utilities/application/createAIUtilityService.js"
        ],
        "setupFiles": [
          "Provider-independent Main AI task executor"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createAIUtilityService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent Main AI orchestration",
        "models": [],
        "status": "Prompt instruction confirmed in source code; runtime availability follows AI Utility Service and Main AI configuration."
      },
      {
        "id": "PROMPTS-014",
        "name": "Prompt Specification Compiler",
        "category": "Prompt optimization",
        "description": "Builds a normalized structured prompt from task, context, constraints, acceptance criteria, output format, language and output-token budget.",
        "uses": "Normalizes input, removes duplicate constraints/criteria, compiles clear sections, estimates token count and optionally asks Main AI to compress the result.",
        "inputs": [
          "task",
          "context",
          "constraints[]",
          "acceptanceCriteria[]",
          "outputFormat",
          "language",
          "maxOutputTokens",
          "useAI",
          "compactOnly"
        ],
        "outputs": [
          "Optimized prompt",
          "Character/token estimates",
          "Optimization mode, provider/model, usage and fallback reason"
        ],
        "promptTemplate": "TASK / CONTEXT / CONSTRAINTS / ACCEPTANCE CRITERIA / OUTPUT FORMAT / RESPONSE RULES. Preserve all requirements; remove repetition only.",
        "related": "AI Utilities Management · Prompt Optimizer; Main AI Execution.",
        "implementationFiles": [
          "backend-new/src/modules/ai-utilities/application/createPromptOptimizerService.js"
        ],
        "setupFiles": [
          "Injected provider-independent taskExecutor; local compiler fallback works without AI"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai-utilities/createPromptOptimizerService.test.js"
        ],
        "documentationFiles": [],
        "provider": "Main AI executor when enabled; local fallback otherwise",
        "models": [],
        "status": "Backend prompt optimizer service confirmed with local fallback and optional AI compression."
      },
      {
        "id": "PROMPTS-015",
        "name": "Dedicated Prompt AI Provider Setup",
        "category": "Prompt AI provider configuration",
        "description": "Keeps Prompt AI as a logically separate service role using Google Gemini API setup metadata; supports listing configured setup and read-only environment scan.",
        "uses": "Provides prompt-generation, prompt-rewriting, prompt-optimization, instruction-structuring and context-preparation setup metadata; scan checks SDK/key/model presence without testing network connectivity.",
        "inputs": [
          "Prompt provider setup registry",
          "Environment variable presence",
          "Optional model configuration"
        ],
        "outputs": [
          "Setup metadata",
          "SDK/API-key/model configured flags",
          "Read-only scan summary"
        ],
        "promptTemplate": "Dedicated Prompt AI role. Keep Prompt AI logically separate from Main AI; provider/model configuration can be changed independently.",
        "related": "AI Provider Management; AI Model Management; AI Prompt Optimization.",
        "implementationFiles": [
          "backend-new/src/modules/ai/infrastructure/promptProviderSetupRegistry.js",
          "backend-new/src/modules/ai/infrastructure/promptProviderSetupScanner.js",
          "backend-new/src/modules/ai/api/createPromptProviderSetupController.js",
          "backend-new/src/modules/ai/api/createPromptProviderSetupRouter.js"
        ],
        "setupFiles": [
          "@google/genai",
          "GEMINI_API_KEY / GOOGLE_API_KEY / GOOGLE_GENAI_API_KEY",
          "GEMINI_PROMPT_MODEL / GEMINI_MODEL"
        ],
        "testFiles": [],
        "documentationFiles": [],
        "provider": "Google Gemini",
        "models": [
          "Environment-configured model; no default model in registry"
        ],
        "status": "Setup registry and read-only scanner confirmed. Scanner does not test API connectivity; do not interpret configured=true as connection verified."
      },
      {
        "id": "PROMPTS-016",
        "name": "Gemini Prompt Optimizer Executor",
        "category": "Prompt AI execution",
        "description": "Dedicated low-thinking Gemini executor for prompt compression, separate from Main AI task-model resolution.",
        "uses": "Sends the compiled optimization instruction to the configured Gemini prompt optimizer model with bounded output tokens, timeout and abort signal.",
        "inputs": [
          "prompt",
          "maxOutputTokens",
          "thinkingLevel",
          "Gemini API key",
          "optional GEMINI_PROMPT_OPTIMIZER_MODEL"
        ],
        "outputs": [
          "Optimized reply",
          "Provider/model metadata",
          "Usage metadata"
        ],
        "promptTemplate": "Rewrite the task specification compactly. Preserve every requirement, constraint and acceptance criterion. Return only the optimized prompt.",
        "related": "Prompt Specification Compiler; Prompt AI Provider Setup; AI Model Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createGeminiPromptOptimizerExecutor.js"
        ],
        "setupFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/client/createGoogleGeminiClient.js",
          "backend-new/src/modules/ai/providers/google-gemini/client/generateGoogleGeminiInteraction.js",
          "GEMINI_API_KEY or supported Google API key environment variable"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createGeminiPromptOptimizerExecutor.test.js"
        ],
        "documentationFiles": [],
        "provider": "Google Gemini",
        "models": [
          "GEMINI_PROMPT_OPTIMIZER_MODEL (default gemini-3.8-flash)"
        ],
        "status": "Dedicated Gemini executor and unit tests confirmed; actual live model access depends on credentials and account availability."
      },
      {
        "id": "PROMPTS-017",
        "name": "Task Understanding Structured Prompt",
        "category": "Task lifecycle prompt",
        "description": "Guides Main AI to interpret a task request and produce validated structured understanding.",
        "uses": "Extracts intent, task objective, constraints, expected outcome and related structured fields before task decomposition.",
        "inputs": [
          "Task description",
          "Optional context"
        ],
        "outputs": [
          "Validated structured task understanding"
        ],
        "promptTemplate": "Understand the task request and return the required structured fields. Validate response shape and bounded lists; do not invent missing user requirements.",
        "related": "AI Functionality Management · Task Understanding; Task Decomposition.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskUnderstandingAbility.js"
        ],
        "setupFiles": [
          "Injected Main AI service"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskUnderstandingAbility.test.js"
        ],
        "documentationFiles": [],
        "provider": "Main AI service",
        "models": [],
        "status": "Task understanding ability and dedicated unit test confirmed; prompt construction is embedded in the ability implementation."
      },
      {
        "id": "PROMPTS-018",
        "name": "Task Decomposition Structured Prompt",
        "category": "Task lifecycle prompt",
        "description": "Guides Main AI to split a task into a bounded, structured set of subtasks.",
        "uses": "Produces task subtasks and structured fields for later analysis and execution planning.",
        "inputs": [
          "Task understanding",
          "Task context"
        ],
        "outputs": [
          "Validated subtask list (bounded by ability rules)"
        ],
        "promptTemplate": "Decompose the understood task into actionable subtasks. Return the required structured JSON shape and keep dependencies and acceptance details explicit.",
        "related": "Task Understanding; Task Analysis; Task Execution.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskDecompositionAbility.js"
        ],
        "setupFiles": [
          "Injected Main AI service"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskDecompositionAbility.test.js"
        ],
        "documentationFiles": [],
        "provider": "Main AI service",
        "models": [],
        "status": "Task decomposition ability and dedicated unit test confirmed; prompt construction is embedded in the ability implementation."
      },
      {
        "id": "PROMPTS-019",
        "name": "Task Analysis Structured Prompt",
        "category": "Task lifecycle prompt",
        "description": "Guides Main AI to analyze complexity, risk, effort and task requirements.",
        "uses": "Creates structured task analysis to inform resource resolution and execution planning.",
        "inputs": [
          "Task and decomposition data",
          "Available context"
        ],
        "outputs": [
          "Validated complexity, risk, effort and analysis fields"
        ],
        "promptTemplate": "Analyze the task and subtasks. Return only the expected structured fields for complexity, risks, effort and dependencies; distinguish unknowns from facts.",
        "related": "Task Understanding; Task Decomposition; Resource Capability Resolution.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskAnalysisAbility.js"
        ],
        "setupFiles": [
          "Injected Main AI service"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskAnalysisAbility.test.js"
        ],
        "documentationFiles": [],
        "provider": "Main AI service",
        "models": [],
        "status": "Task analysis ability and dedicated unit test confirmed; prompt construction is embedded in the ability implementation."
      },
      {
        "id": "PROMPTS-020",
        "name": "Task Execution Plan Validation Prompt Contract",
        "category": "Task execution prompt contract",
        "description": "Defines the structured execution-plan contract consumed by the task execution ability; execution itself delegates approved steps to an injected executor.",
        "uses": "Requires a READY plan whose steps cover each decomposed subtask exactly once and whose waves map valid dependencies.",
        "inputs": [
          "Validated decomposition",
          "Execution plan",
          "Resource resolution",
          "Approval authorization"
        ],
        "outputs": [
          "Execution results per subtask",
          "Execution status and progress"
        ],
        "promptTemplate": "Execution plan must cover each subtask exactly once. Only execute a READY plan through the injected approved step executor; never discover or invent tools.",
        "related": "Task Decomposition; Resource Capability Resolution; AI Tools Management; AI Execution Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "setupFiles": [
          "Injected approved executeStep function; optional verifyStep"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskExecutionAbility.test.js"
        ],
        "documentationFiles": [],
        "provider": "Plan generation is upstream; execution uses injected executor",
        "models": [],
        "status": "Execution contract and ability confirmed. This is not a general-purpose tool-calling integration."
      },
      {
        "id": "PROMPTS-021",
        "name": "Task Result Delivery Formatting Rules",
        "category": "Output prompt / formatting rules",
        "description": "Prepares a truthful user-facing task report from execution and verification results.",
        "uses": "Formats result as Markdown, text or JSON; preserves verified/failed/review status and redacts secret-like object keys.",
        "inputs": [
          "Task",
          "Execution result",
          "Verification result",
          "Response language",
          "Output format"
        ],
        "outputs": [
          "Sanitized user-facing report",
          "Truthful completion status"
        ],
        "promptTemplate": "Report only supplied execution and verification facts. Do not change execution state or claim verification unless verification status is VERIFIED.",
        "related": "AI Input & Output Management; Validation Management; AI Evaluation Management.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskResultDeliveryAbility.js"
        ],
        "setupFiles": [
          "No separate provider setup; pure result preparation ability"
        ],
        "testFiles": [
          "backend-new/tests/unit/modules/ai/application/createTaskResultDeliveryAbility.test.js"
        ],
        "documentationFiles": [],
        "provider": "Provider-independent formatting",
        "models": [],
        "status": "Result delivery and dedicated unit tests confirmed; formatting rules are embedded in application code."
      }
    ]
  },
  {
    "id": "processing",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Processing Management",
    "description": "Source-backed processing stages across input intake, task preparation, planning, resource resolution, execution, verification and output delivery.",
    "examples": [
      "Normalize heterogeneous inputs",
      "Validate MIME and safe file references",
      "Analyze and decompose tasks",
      "Resolve capabilities and resources",
      "Execute and verify plans",
      "Sanitize and prepare outputs"
    ],
    "fields": [
      "ID",
      "Name",
      "Processing stage",
      "Description",
      "Uses",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Implementation files",
      "Setup / dependency files",
      "Test files",
      "Compatibility / limitations",
      "Integration / verification status"
    ],
    "records": [
      {
        "id": "PROCESSING-001",
        "name": "Provider-neutral input normalization",
        "category": "Input intake",
        "description": "Converts text, structured data, file references and public URLs into a normalized provider-neutral contract.",
        "uses": "Converts text, structured data, file references and public URLs into a normalized provider-neutral contract.",
        "inputs": [
          "Text",
          "structured JSON",
          "file metadata",
          "URLs"
        ],
        "outputs": [
          "Normalized text, structured data, modality labels and processing flags"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Accepts up to 20 file/URL references; text up to 100,000 characters; individual file up to 25 MB and aggregate files up to 100 MB; structured data up to 64 KB.",
        "implementationFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented source and dedicated unit tests identified. File bytes are not parsed here."
      },
      {
        "id": "PROCESSING-002",
        "name": "MIME and modality classification",
        "category": "Input intake",
        "description": "Classifies supported MIME types into text, structured, document, image, audio and video modalities. Unsupported MIME types are rejected rather than guessed from filenames.",
        "uses": "Classifies supported MIME types into text, structured, document, image, audio and video modalities. Unsupported MIME types are rejected rather than guessed from filenames.",
        "inputs": [
          "File MIME type"
        ],
        "outputs": [
          "Normalized MIME type and modality or validation error"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Supported MIME list is explicitly allow-listed in the intake service.",
        "implementationFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented source and dedicated unit tests identified."
      },
      {
        "id": "PROCESSING-003",
        "name": "Safe file descriptor validation",
        "category": "Input intake",
        "description": "Validates opaque file IDs, safe filenames, MIME type, file size and opaque storage references before downstream processing.",
        "uses": "Validates opaque file IDs, safe filenames, MIME type, file size and opaque storage references before downstream processing.",
        "inputs": [
          "File descriptor metadata"
        ],
        "outputs": [
          "Safe file reference with PENDING_PROCESSOR status, or validation errors"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "This validates metadata only; it does not read file bytes or parse document contents.",
        "implementationFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented source and dedicated unit tests identified."
      },
      {
        "id": "PROCESSING-004",
        "name": "Public URL safety normalization",
        "category": "Input intake",
        "description": "Accepts absolute public HTTP/HTTPS URLs, removes fragments and rejects credentials, localhost and private/local network targets.",
        "uses": "Accepts absolute public HTTP/HTTPS URLs, removes fragments and rejects credentials, localhost and private/local network targets.",
        "inputs": [
          "URL strings"
        ],
        "outputs": [
          "Normalized URL references with PENDING_FETCH_POLICY status, or validation errors"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "URL fetching is not performed by this service. A separate fetch policy/processor is required.",
        "implementationFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented source and dedicated unit tests identified."
      },
      {
        "id": "PROCESSING-005",
        "name": "Structured data normalization",
        "category": "Input intake",
        "description": "Checks structured input is a plain object or array, JSON-serializable and within the configured byte limit; clones it into the normalized contract.",
        "uses": "Checks structured input is a plain object or array, JSON-serializable and within the configured byte limit; clones it into the normalized contract.",
        "inputs": [
          "JSON object or array"
        ],
        "outputs": [
          "Normalized structured data and structured modality"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "64 KB maximum structured-data payload in the current intake limits.",
        "implementationFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.test.js"
        ],
        "documentationFiles": [],
        "status": "Implemented source and dedicated unit tests identified."
      },
      {
        "id": "PROCESSING-006",
        "name": "Task understanding and clarification gate",
        "category": "Task preparation",
        "description": "Understands task intent before execution and blocks the pipeline with a clarification question when required information is missing.",
        "uses": "Understands task intent before execution and blocks the pipeline with a clarification question when required information is missing.",
        "inputs": [
          "Task text, context, preferences, response language and request ID"
        ],
        "outputs": [
          "Structured understanding or clarification-required result"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Called by the Aether task execution pipeline before task analysis and planning.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskUnderstandingAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability source identified; dedicated test reference not confirmed here."
      },
      {
        "id": "PROCESSING-007",
        "name": "Task analysis and decomposition",
        "category": "Task preparation",
        "description": "Analyzes task complexity, risks and resource needs, then decomposes the request into dependent subtasks for planning.",
        "uses": "Analyzes task complexity, risks and resource needs, then decomposes the request into dependent subtasks for planning.",
        "inputs": [
          "Task, understanding result, context and response language"
        ],
        "outputs": [
          "Analysis and structured subtasks with dependency relationships"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Pipeline runs analysis before decomposition; subtasks are later matched one-to-one with execution-plan steps.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskAnalysisAbility.js",
          "backend-new/src/modules/ai/application/createTaskDecompositionAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability sources identified; dedicated test references not confirmed here."
      },
      {
        "id": "PROCESSING-008",
        "name": "Execution plan validation",
        "category": "Planning",
        "description": "Normalizes and validates Main AI's execution plan, including readiness, subtask coverage, execution mode, priority, waves, dependencies and completion checks.",
        "uses": "Normalizes and validates Main AI's execution plan, including readiness, subtask coverage, execution mode, priority, waves, dependencies and completion checks.",
        "inputs": [
          "Task, understanding, analysis, decomposition and context"
        ],
        "outputs": [
          "Validated READY/BLOCKED/NEEDS_APPROVAL plan"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Limits plan size to 20 steps; rejects unknown/duplicate subtasks and invalid dependency ordering.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createExecutionPlanningAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability source identified; dedicated test reference not confirmed here."
      },
      {
        "id": "PROCESSING-009",
        "name": "Resource capability resolution",
        "category": "Resource resolution",
        "description": "Separates built-in Main AI capabilities from additional task resources and resolves provider/model, tool and utility capability requirements against available resources.",
        "uses": "Separates built-in Main AI capabilities from additional task resources and resolves provider/model, tool and utility capability requirements against available resources.",
        "inputs": [
          "Analysis requirements, decomposition, task/admin/user resource catalogue and user preferences"
        ],
        "outputs": [
          "Resolved resources, readiness state and missing-resource request descriptors"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Missing-resource persistence is delegated to the resource request application service; this ability does not create database records itself.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createResourceCapabilityResolutionAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability source identified; runtime resource catalogue is injected."
      },
      {
        "id": "PROCESSING-010",
        "name": "Task execution coordination",
        "category": "Execution",
        "description": "Coordinates validated execution-plan steps, dependencies, sequential/parallel waves, progress reporting, result size limits and optional per-step verification.",
        "uses": "Coordinates validated execution-plan steps, dependencies, sequential/parallel waves, progress reporting, result size limits and optional per-step verification.",
        "inputs": [
          "Task, READY plan, READY resource resolution, decomposition and injected step executor"
        ],
        "outputs": [
          "Ordered step outcomes and execution summary"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Tools are invoked only through an injected executor; the ability does not discover or invent tools. Parallelism follows declared waves.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskExecutionAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability source identified; actual tool access depends on injected executor."
      },
      {
        "id": "PROCESSING-011",
        "name": "Execution evidence and acceptance verification",
        "category": "Verification",
        "description": "Evaluates execution evidence against task success criteria and plan completion checks; each criterion must be PASS, FAIL or UNCERTAIN.",
        "uses": "Evaluates execution evidence against task success criteria and plan completion checks; each criterion must be PASS, FAIL or UNCERTAIN.",
        "inputs": [
          "Task, execution plan, execution results and injected criteria evaluator"
        ],
        "outputs": [
          "Verification status, criterion explanations and evidence"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Requires at least one criterion; evaluator is injected; the verifier does not execute tasks or fabricate evidence.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createExecutionVerificationAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability source identified; actual evaluation depends on injected evaluator."
      },
      {
        "id": "PROCESSING-012",
        "name": "Output sanitization and delivery preparation",
        "category": "Output delivery",
        "description": "Prepares truthful Markdown, text or JSON task reports, bounds output size and removes sensitive fields by key before presenting the report.",
        "uses": "Prepares truthful Markdown, text or JSON task reports, bounds output size and removes sensitive fields by key before presenting the report.",
        "inputs": [
          "Task, execution summary, verification result and output-format preference"
        ],
        "outputs": [
          "Sanitized report content and delivery status"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Supports markdown, text and JSON; preparation itself does not persist or externally transmit the report.",
        "implementationFiles": [
          "backend-new/src/modules/ai/application/createTaskResultDeliveryAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented ability source identified; dedicated test reference not confirmed here."
      },
      {
        "id": "PROCESSING-013",
        "name": "Optional ability output quality gate",
        "category": "Output quality",
        "description": "Checks selected optional ability outputs against ability-specific required fields and structural contracts before forwarding them.",
        "uses": "Checks selected optional ability outputs against ability-specific required fields and structural contracts before forwarding them.",
        "inputs": [
          "Ability candidate and ability output"
        ],
        "outputs": [
          "VALID/INVALID structural assessment and human-review signal"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Structural validation only; a VALID result is not proof of factual accuracy.",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented source identified; dedicated test reference not confirmed here."
      },
      {
        "id": "PROCESSING-014",
        "name": "Aether processing pipeline orchestration",
        "category": "Pipeline orchestration",
        "description": "Coordinates task understanding, analysis, optional abilities, decomposition, planning, resource resolution, execution, verification and result delivery without duplicating persistence or adapter responsibilities.",
        "uses": "Coordinates task understanding, analysis, optional abilities, decomposition, planning, resource resolution, execution, verification and result delivery without duplicating persistence or adapter responsibilities.",
        "inputs": [
          "Task ID, owner, instructions, preferences, classifications and injected ability/service dependencies"
        ],
        "outputs": [
          "Progress events, execution lifecycle result, verification and prepared delivery output"
        ],
        "provider": "Main AI / provider-neutral application layer",
        "models": [
          "Configured Main AI and injected task resources where applicable"
        ],
        "related": "Approval checks run before Main AI calls; optional post-execution abilities consume persisted execution records; actual stage wiring depends on injected services.",
        "implementationFiles": [
          "backend-new/src/modules/task-collections/application/createAetherTaskExecutionPipelineService.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Implemented orchestration source identified; dedicated test reference not confirmed here."
      }
    ]
  },
  {
    "id": "compatibility",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Compatibility Management",
    "description": "Source-backed compatibility reference for provider adapters, model capabilities, input/output modalities, operation guards, restrictions and runtime readiness.",
    "examples": [
      "Claude Haiku + PDF/image/text",
      "Gemini + embeddings/live/TTS",
      "Groq + chat/moderation/Whisper",
      "Input modality → model capability → processor requirement"
    ],
    "fields": [
      "ID",
      "Name",
      "Compatibility category",
      "Description",
      "Uses",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Implementation files",
      "Setup / dependency files",
      "Test files",
      "Compatibility / limitations",
      "Integration / verification status"
    ],
    "records": [
      {
        "id": "COMPATIBILITY-001",
        "name": "Provider adapter protocol compatibility",
        "category": "Provider adapters",
        "description": "Checks whether a model setup exposes the operation required by a task rather than assuming every provider/model supports generic chat.",
        "uses": "Checks whether a model setup exposes the operation required by a task rather than assuming every provider/model supports generic chat.",
        "inputs": [
          "Provider ID",
          "model key",
          "requested operation"
        ],
        "outputs": [
          "Adapter method and capability match or a capability mismatch"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "The adapter API differs by provider. A registered model is not proof of account access or a successful live connection.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/shared/providerUtilities.js",
          "backend-new/src/modules/ai/providers/shared/httpProviderClient.js"
        ],
        "setupFiles": [],
        "testFiles": [],
        "documentationFiles": [],
        "status": "Provider adapter implementations identified; per-model access still requires a live probe."
      },
      {
        "id": "COMPATIBILITY-002",
        "name": "Claude Haiku 5.5 direct input and output compatibility",
        "category": "Model modality",
        "description": "Supports text, JSON-serialized structured text, JPEG/PNG/GIF/WebP images, PDF, tool use and structured JSON schema output; does not directly accept audio, video, Office documents or arbitrary URL fetching.",
        "uses": "Supports text, JSON-serialized structured text, JPEG/PNG/GIF/WebP images, PDF, tool use and structured JSON schema output; does not directly accept audio, video, Office documents or arbitrary URL fetching.",
        "inputs": [
          "Text",
          "supported image MIME",
          "PDF",
          "tool definitions"
        ],
        "outputs": [
          "Text response or tool-use blocks",
          "structured JSON output"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Audio/video/Office files need a separate processor or conversion before this model. Output audio/video/generated files are not supported by this adapter capability contract.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/providers/anthropic/utility.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Explicit capability contract and unit tests identified; connection status is separate."
      },
      {
        "id": "COMPATIBILITY-003",
        "name": "Gemini generation model compatibility",
        "category": "Model modality",
        "description": "Generation-capable Gemini and Gemma entries route through models.generateContent; catalogued modalities include text, image and video, but the exact supported payload and endpoint must be checked per model.",
        "uses": "Generation-capable Gemini and Gemma entries route through models.generateContent; catalogued modalities include text, image and video, but the exact supported payload and endpoint must be checked per model.",
        "inputs": [
          "Model key",
          "text and model-supported media payload"
        ],
        "outputs": [
          "Generated content response"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Only generation/robotics capabilities may call generateContent. A catalogue modality label is not an exhaustive MIME or payload guarantee.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Setup factory and model catalogue exist; endpoint/account test required for each model."
      },
      {
        "id": "COMPATIBILITY-004",
        "name": "Gemini Embedding 2 input compatibility",
        "category": "Embedding operation",
        "description": "Routes embedding requests through models.embedContent and declares text, image, audio, video and PDF modalities in the model catalogue.",
        "uses": "Routes embedding requests through models.embedContent and declares text, image, audio, video and PDF modalities in the model catalogue.",
        "inputs": [
          "Embedding-compatible content and optional task type / output dimensionality"
        ],
        "outputs": [
          "Embedding response"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Embedding is not chat generation. Do not route it through generateContent; actual input constraints must follow the model endpoint documentation and live tests.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Dedicated embedContent adapter method identified; account/model connection still needs verification."
      },
      {
        "id": "COMPATIBILITY-005",
        "name": "Gemini Live and realtime session compatibility",
        "category": "Realtime audio/video",
        "description": "Live-capability models use live.connect and a wrapped session exposing realtime input, client content, tool responses and close lifecycle.",
        "uses": "Live-capability models use live.connect and a wrapped session exposing realtime input, client content, tool responses and close lifecycle.",
        "inputs": [
          "Realtime session configuration, callbacks and supported realtime input"
        ],
        "outputs": [
          "Live session events and realtime responses"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Only models in the live capability set can connect. SDK live.connect support and model endpoint availability are runtime requirements.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Live adapter and session lifecycle are implemented; model-specific live endpoint test remains required."
      },
      {
        "id": "COMPATIBILITY-006",
        "name": "Gemini text-to-speech compatibility",
        "category": "Audio generation",
        "description": "Text-to-speech models use generateContent with AUDIO response modality and a speech voice configuration; this is distinct from general text generation.",
        "uses": "Text-to-speech models use generateContent with AUDIO response modality and a speech voice configuration; this is distinct from general text generation.",
        "inputs": [
          "Non-empty text",
          "optional voice name"
        ],
        "outputs": [
          "Generated audio payload"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Only text-to-speech capability models can call generateSpeech; do not infer that all Gemini generation models can produce audio.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Dedicated capability guard and adapter method identified; live audio endpoint test required."
      },
      {
        "id": "COMPATIBILITY-007",
        "name": "Lyria Realtime music adapter requirement",
        "category": "Audio / music generation",
        "description": "Lyria is catalogued as music-generation and has a separate optional setup path, but its catalogue explicitly marks a dedicated music-generation adapter as required.",
        "uses": "Lyria is catalogued as music-generation and has a separate optional setup path, but its catalogue explicitly marks a dedicated music-generation adapter as required.",
        "inputs": [
          "Music-generation request and realtime session configuration"
        ],
        "outputs": [
          "Music-generation stream or audio output after adapter implementation"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Do not treat Lyria as ordinary generateContent, speech synthesis or a ready task utility.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/google-gemini/models/lyria-realtime/setup.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Adapter-required catalogue status; not verified as a completed music-generation integration."
      },
      {
        "id": "COMPATIBILITY-008",
        "name": "Restricted Gemini 2.5 Flash Lite compatibility",
        "category": "Model availability restriction",
        "description": "Keeps the legacy model entry visible for compatibility but blocks calls when the catalogue status is RESTRICTED_FOR_NEW_PROJECTS and identifies Gemini 3.1 Flash Lite as replacement.",
        "uses": "Keeps the legacy model entry visible for compatibility but blocks calls when the catalogue status is RESTRICTED_FOR_NEW_PROJECTS and identifies Gemini 3.1 Flash Lite as replacement.",
        "inputs": [
          "Model key and provider setup status"
        ],
        "outputs": [
          "Blocked compatibility result or replacement reference"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "A configured API key does not bypass the restricted model status; setup rejects before client creation.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Restriction and blocked-call behavior covered by setup tests."
      },
      {
        "id": "COMPATIBILITY-009",
        "name": "Groq chat completion model compatibility",
        "category": "Text generation",
        "description": "GPT OSS 120B and GPT OSS 20B expose chat completion; the setup guards operation type before calling chat.completions.create.",
        "uses": "GPT OSS 120B and GPT OSS 20B expose chat completion; the setup guards operation type before calling chat.completions.create.",
        "inputs": [
          "Non-empty chat messages and generation options"
        ],
        "outputs": [
          "Chat completion response"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Model access is account-specific. Setup readiness remains false until a successful testConnection.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Operation guard and mocked adapter test identified; account probe required."
      },
      {
        "id": "COMPATIBILITY-010",
        "name": "Groq moderation model compatibility",
        "category": "Prompt safety / moderation",
        "description": "GPT OSS Safeguard 20B and Llama Prompt Guard 2 entries are catalogued with moderation capability and route through moderateContent rather than general chat utility selection.",
        "uses": "GPT OSS Safeguard 20B and Llama Prompt Guard 2 entries are catalogued with moderation capability and route through moderateContent rather than general chat utility selection.",
        "inputs": [
          "Text messages for moderation"
        ],
        "outputs": [
          "Moderation/completion response from the selected moderation model"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "The adapter method uses the chat completions endpoint behind a moderation capability guard; this does not itself establish a complete safety policy.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Capability-specific method and model catalogue identified; live access still requires testing."
      },
      {
        "id": "COMPATIBILITY-011",
        "name": "Groq Whisper transcription and translation compatibility",
        "category": "Audio input",
        "description": "Whisper Large V3 supports transcription and translation; Whisper Large V3 Turbo supports transcription only. The setup rejects unsupported chat or translation operations.",
        "uses": "Whisper Large V3 supports transcription and translation; Whisper Large V3 Turbo supports transcription only. The setup rejects unsupported chat or translation operations.",
        "inputs": [
          "Audio file and operation-specific options"
        ],
        "outputs": [
          "Transcribed text or translated text"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Turbo translation is explicitly rejected. Input audio encoding, size and account limits must be checked against the provider endpoint.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Operation restrictions covered by adapter tests; actual provider access is account-specific."
      },
      {
        "id": "COMPATIBILITY-012",
        "name": "DeepSeek text model adapter compatibility",
        "category": "Text generation / reasoning",
        "description": "DeepSeek provider registry exposes catalogue entries for chat and reasoning models through a provider-specific OpenAI-compatible HTTP client; catalogue status requires connection testing.",
        "uses": "DeepSeek provider registry exposes catalogue entries for chat and reasoning models through a provider-specific OpenAI-compatible HTTP client; catalogue status requires connection testing.",
        "inputs": [
          "Text chat messages and provider-supported generation options"
        ],
        "outputs": [
          "Text completion response"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Registry presence and credential detection do not prove a particular model is available to the account; reasoning-specific response semantics require model-aware handling.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/deepseek/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/deepseek/utility.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/deepseek/tests/providerSetup.test.js"
        ],
        "documentationFiles": [],
        "status": "Provider adapter and setup tests identified; model connection test required."
      },
      {
        "id": "COMPATIBILITY-013",
        "name": "NVIDIA NIM text model adapter compatibility",
        "category": "Text generation",
        "description": "NVIDIA NIM catalogue entries expose text chat-completion capability through the provider-specific OpenAI-compatible HTTP client.",
        "uses": "NVIDIA NIM catalogue entries expose text chat-completion capability through the provider-specific OpenAI-compatible HTTP client.",
        "inputs": [
          "Text chat messages and generation options"
        ],
        "outputs": [
          "Text completion response"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Only catalogue entries are described here. API key detection and model registry existence are not proof of endpoint availability or successful generation.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/nvidia-nim/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/nvidia-nim/utility.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/nvidia-nim/tests/providerSetup.test.js"
        ],
        "documentationFiles": [],
        "status": "Provider adapter and setup tests identified; per-model connection test required."
      },
      {
        "id": "COMPATIBILITY-014",
        "name": "OpenAI chat, image and embedding operation compatibility",
        "category": "Text / image / embedding",
        "description": "GPT-4.1 and GPT-4.1 mini are catalogued for text and image chat; Text Embedding 3 Small is a separate embedding capability and must not be routed as chat completion.",
        "uses": "GPT-4.1 and GPT-4.1 mini are catalogued for text and image chat; Text Embedding 3 Small is a separate embedding capability and must not be routed as chat completion.",
        "inputs": [
          "Chat messages with model-supported image content, or embedding input depending on model"
        ],
        "outputs": [
          "Chat completion or embedding vector depending on operation"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "The shared HTTP provider client is OpenAI-compatible; this source set does not prove the complete image payload or embedding method contract for every model.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/openai/catalog/model-catalog.js",
          "backend-new/src/modules/ai/providers/openai/utility.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/openai/tests/providerSetup.test.js"
        ],
        "documentationFiles": [],
        "status": "Model capability catalogue and provider registry identified; per-operation adapter support needs verification."
      },
      {
        "id": "COMPATIBILITY-015",
        "name": "Universal input to model modality compatibility gate",
        "category": "Cross-provider input routing",
        "description": "Separates accepted input metadata from actual model support. Intake labels modalities and leaves file processing pending; provider/model capability checks must decide direct support versus required conversion or collection request.",
        "uses": "Separates accepted input metadata from actual model support. Intake labels modalities and leaves file processing pending; provider/model capability checks must decide direct support versus required conversion or collection request.",
        "inputs": [
          "Normalized text, structured data, file MIME/modality and URL references",
          "target provider/model capability contract"
        ],
        "outputs": [
          "DIRECT_SUPPORTED, REQUIRES_PROCESSOR, UNSUPPORTED or NEEDS_RESOURCE decision"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Universal intake does not parse files, fetch URLs or prove a model can consume a modality. Conversion/processor availability must be resolved separately.",
        "implementationFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
          "backend-new/src/modules/ai/application/createResourceCapabilityResolutionAbility.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/services/universalInputIntake.test.js",
          "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Intake and Claude modality contract are implemented; do not represent this record as a universal live compatibility engine."
      },
      {
        "id": "COMPATIBILITY-016",
        "name": "Credential, endpoint and runtime readiness compatibility",
        "category": "Runtime readiness",
        "description": "Separates catalogue registration, credential configured, endpoint callable, connection verified and runtime ready. Google and Groq setup status explicitly avoid marking a model ready before a successful probe.",
        "uses": "Separates catalogue registration, credential configured, endpoint callable, connection verified and runtime ready. Google and Groq setup status explicitly avoid marking a model ready before a successful probe.",
        "inputs": [
          "Provider/model setup status, credential availability and connection-test result"
        ],
        "outputs": [
          "Configured / available / connectionVerified / ready status"
        ],
        "provider": "Provider/model-specific compatibility",
        "models": [
          "See record scope and implementation catalogue"
        ],
        "related": "Prompt setup scanner is read-only and explicitly does not test network connectivity. Never label configured credentials as verified connectivity.",
        "implementationFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
          "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
          "backend-new/src/modules/ai/infrastructure/promptProviderSetupScanner.js"
        ],
        "setupFiles": [],
        "testFiles": [
          "backend-new/src/modules/ai/providers/google-gemini/tests/googleAIModelSetupFactory.test.js",
          "backend-new/src/modules/ai/providers/groq/tests/groqModelSetupFactory.test.js"
        ],
        "documentationFiles": [],
        "status": "Readiness-state separation is implemented and partially covered by setup tests."
      }
    ]
  },
  {
    "id": "tasks",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Task Management",
    "description": "Tasks registered by the integrated Anthropic Claude Haiku 5.5, Google Gemini and Groq task utility services. This catalogue lists model-supported AI tasks, not internal Aether lifecycle stages.",
    "examples": [
      "Text generation and summarization",
      "Code generation and review",
      "Image understanding",
      "Speech generation and audio transcription",
      "Text and multimodal embeddings",
      "Robotics scene understanding and planning",
      "Safety and prompt-injection review"
    ],
    "fields": [
      "Task ID",
      "Task name",
      "Category",
      "Task level",
      "Uses / instruction",
      "Inputs",
      "Outputs",
      "Integrated provider / models",
      "Implementation files",
      "Setup / dependency files",
      "Test files",
      "Integration status"
    ],
    "records": [
      {
        "id": "AITASK-001",
        "taskKey": "answer",
        "name": "Answer",
        "category": "communication",
        "level": "micro",
        "description": "Answer accurately and directly; state uncertainty when needed.",
        "uses": "Answer accurately and directly; state uncertainty when needed.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash",
          "OpenAI GPT OSS 120B",
          "OpenAI GPT OSS 20B"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-120b",
            "modelName": "OpenAI GPT OSS 120B"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-20b",
            "modelName": "OpenAI GPT OSS 20B"
          }
        ],
        "related": "Utility task key: answer. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini",
          "Groq"
        ]
      },
      {
        "id": "AITASK-002",
        "taskKey": "explain",
        "name": "Explain",
        "category": "communication",
        "level": "micro",
        "description": "Explain clearly at the requested level with useful examples.",
        "uses": "Explain clearly at the requested level with useful examples.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: explain. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-003",
        "taskKey": "summarize",
        "name": "Summarize",
        "category": "analysis",
        "level": "small",
        "description": "Summarize supplied content while preserving important facts and conclusions.",
        "uses": "Summarize supplied content while preserving important facts and conclusions.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash",
          "OpenAI GPT OSS 120B",
          "OpenAI GPT OSS 20B"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-120b",
            "modelName": "OpenAI GPT OSS 120B"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-20b",
            "modelName": "OpenAI GPT OSS 20B"
          }
        ],
        "related": "Utility task key: summarize. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini",
          "Groq"
        ]
      },
      {
        "id": "AITASK-004",
        "taskKey": "analyze",
        "name": "Analyze",
        "category": "analysis",
        "level": "medium",
        "description": "Analyze systematically; separate evidence, inference, risks and conclusions.",
        "uses": "Analyze systematically; separate evidence, inference, risks and conclusions.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: analyze. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-005",
        "taskKey": "compare",
        "name": "Compare",
        "category": "analysis",
        "level": "small",
        "description": "Compare items using relevant criteria and state similarities and differences.",
        "uses": "Compare items using relevant criteria and state similarities and differences.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: compare. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-006",
        "taskKey": "extract",
        "name": "Extract information",
        "category": "extraction",
        "level": "small",
        "description": "Extract requested facts faithfully; do not infer missing values.",
        "uses": "Extract requested facts faithfully; do not infer missing values.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash",
          "OpenAI GPT OSS 120B",
          "OpenAI GPT OSS 20B"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-120b",
            "modelName": "OpenAI GPT OSS 120B"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-20b",
            "modelName": "OpenAI GPT OSS 20B"
          }
        ],
        "related": "Utility task key: extract. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini",
          "Groq"
        ]
      },
      {
        "id": "AITASK-007",
        "taskKey": "classify",
        "name": "Classify",
        "category": "classification",
        "level": "small",
        "description": "Classify content using requested labels and flag ambiguity.",
        "uses": "Classify content using requested labels and flag ambiguity.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: classify. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-008",
        "taskKey": "translate",
        "name": "Translate",
        "category": "language",
        "level": "micro",
        "description": "Translate faithfully while preserving meaning, tone, names, numbers and formatting.",
        "uses": "Translate faithfully while preserving meaning, tone, names, numbers and formatting.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: translate. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-009",
        "taskKey": "rewrite",
        "name": "Rewrite",
        "category": "writing",
        "level": "micro",
        "description": "Rewrite for the requested audience, tone and purpose without changing meaning.",
        "uses": "Rewrite for the requested audience, tone and purpose without changing meaning.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: rewrite. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-010",
        "taskKey": "proofread",
        "name": "Proofread",
        "category": "writing",
        "level": "micro",
        "description": "Correct grammar, spelling, punctuation and clarity while preserving meaning.",
        "uses": "Correct grammar, spelling, punctuation and clarity while preserving meaning.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: proofread. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-011",
        "taskKey": "brainstorm",
        "name": "Brainstorm",
        "category": "ideation",
        "level": "small",
        "description": "Generate diverse relevant ideas, avoid duplicates and briefly explain each.",
        "uses": "Generate diverse relevant ideas, avoid duplicates and briefly explain each.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: brainstorm. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-012",
        "taskKey": "plan",
        "name": "Plan",
        "category": "planning",
        "level": "medium",
        "description": "Create actionable steps, dependencies, risks and completion criteria.",
        "uses": "Create actionable steps, dependencies, risks and completion criteria.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: plan. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-013",
        "taskKey": "reason",
        "name": "Reason through a problem",
        "category": "reasoning",
        "level": "medium",
        "description": "Solve carefully and present key reasoning and a verifiable conclusion without hidden chain-of-thought.",
        "uses": "Solve carefully and present key reasoning and a verifiable conclusion without hidden chain-of-thought.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash",
          "OpenAI GPT OSS 120B",
          "OpenAI GPT OSS 20B"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-120b",
            "modelName": "OpenAI GPT OSS 120B"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-20b",
            "modelName": "OpenAI GPT OSS 20B"
          }
        ],
        "related": "Utility task key: reason. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini",
          "Groq"
        ]
      },
      {
        "id": "AITASK-014",
        "taskKey": "code_generate",
        "name": "Generate code",
        "category": "software",
        "level": "medium",
        "description": "Produce maintainable code following stated language, environment and constraints.",
        "uses": "Produce maintainable code following stated language, environment and constraints.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash",
          "OpenAI GPT OSS 120B",
          "OpenAI GPT OSS 20B"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-120b",
            "modelName": "OpenAI GPT OSS 120B"
          },
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-20b",
            "modelName": "OpenAI GPT OSS 20B"
          }
        ],
        "related": "Utility task key: code_generate. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini",
          "Groq"
        ]
      },
      {
        "id": "AITASK-015",
        "taskKey": "code_review",
        "name": "Review code",
        "category": "software",
        "level": "medium",
        "description": "Review correctness, security, maintainability and performance; prioritize actionable findings.",
        "uses": "Review correctness, security, maintainability and performance; prioritize actionable findings.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: code_review. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-016",
        "taskKey": "debug",
        "name": "Debug code",
        "category": "software",
        "level": "medium",
        "description": "Diagnose failures from supplied evidence and provide a minimal fix.",
        "uses": "Diagnose failures from supplied evidence and provide a minimal fix.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: debug. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-017",
        "taskKey": "image_understanding",
        "name": "Understand images",
        "category": "multimodal",
        "level": "small",
        "description": "Analyze supplied images; distinguish visible evidence from uncertain interpretation.",
        "uses": "Analyze supplied images; distinguish visible evidence from uncertain interpretation.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: image_understanding. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-018",
        "taskKey": "pdf_analysis",
        "name": "Analyze PDF",
        "category": "documents",
        "level": "small",
        "description": "Analyze supplied PDF text, tables, charts and page visuals; cite page numbers when useful.",
        "uses": "Analyze supplied PDF text, tables, charts and page visuals; cite page numbers when useful.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: pdf_analysis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-019",
        "taskKey": "structured_extract",
        "name": "Structured extraction",
        "category": "data",
        "level": "small",
        "description": "Extract requested information into the exact supplied JSON schema.",
        "uses": "Extract requested information into the exact supplied JSON schema.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: structured_extract. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-020",
        "taskKey": "data_transform",
        "name": "Transform data",
        "category": "data",
        "level": "small",
        "description": "Transform supplied data while preserving values and reporting lossy changes.",
        "uses": "Transform supplied data while preserving values and reporting lossy changes.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: data_transform. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-021",
        "taskKey": "tool_selection",
        "name": "Select tools",
        "category": "tools",
        "level": "small",
        "description": "Choose only supplied appropriate tools; otherwise answer directly.",
        "uses": "Choose only supplied appropriate tools; otherwise answer directly.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: tool_selection. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-022",
        "taskKey": "shorten",
        "name": "Shorten text",
        "category": "writing",
        "level": "micro",
        "description": "Shorten supplied text while preserving essential meaning.",
        "uses": "Shorten supplied text while preserving essential meaning.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: shorten. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-023",
        "taskKey": "expand",
        "name": "Expand text",
        "category": "writing",
        "level": "micro",
        "description": "Expand supplied points into clear prose without inventing facts.",
        "uses": "Expand supplied points into clear prose without inventing facts.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: expand. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-024",
        "taskKey": "change_tone",
        "name": "Change tone",
        "category": "writing",
        "level": "micro",
        "description": "Adjust tone while preserving meaning and facts.",
        "uses": "Adjust tone while preserving meaning and facts.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: change_tone. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-025",
        "taskKey": "format_text",
        "name": "Format text",
        "category": "writing",
        "level": "micro",
        "description": "Format supplied content into a requested readable structure.",
        "uses": "Format supplied content into a requested readable structure.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: format_text. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-026",
        "taskKey": "generate_title",
        "name": "Generate title",
        "category": "writing",
        "level": "micro",
        "description": "Create concise relevant titles for supplied content.",
        "uses": "Create concise relevant titles for supplied content.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: generate_title. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-027",
        "taskKey": "extract_keywords",
        "name": "Extract keywords",
        "category": "extraction",
        "level": "micro",
        "description": "Extract relevant keywords and phrases from supplied content.",
        "uses": "Extract relevant keywords and phrases from supplied content.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: extract_keywords. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-028",
        "taskKey": "detect_sentiment",
        "name": "Detect sentiment",
        "category": "classification",
        "level": "micro",
        "description": "Identify expressed sentiment and cite textual signals.",
        "uses": "Identify expressed sentiment and cite textual signals.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: detect_sentiment. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-029",
        "taskKey": "detect_intent",
        "name": "Detect intent",
        "category": "classification",
        "level": "micro",
        "description": "Identify likely communicative intent and flag ambiguity.",
        "uses": "Identify likely communicative intent and flag ambiguity.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: detect_intent. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-030",
        "taskKey": "outline",
        "name": "Create outline",
        "category": "planning",
        "level": "small",
        "description": "Create a logical outline with sections and hierarchy.",
        "uses": "Create a logical outline with sections and hierarchy.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: outline. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-031",
        "taskKey": "key_points",
        "name": "Identify key points",
        "category": "extraction",
        "level": "small",
        "description": "Identify central points, supporting details and caveats.",
        "uses": "Identify central points, supporting details and caveats.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: key_points. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-032",
        "taskKey": "faq_generate",
        "name": "Generate FAQs",
        "category": "writing",
        "level": "small",
        "description": "Create useful source-grounded questions and answers.",
        "uses": "Create useful source-grounded questions and answers.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: faq_generate. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-033",
        "taskKey": "email_draft",
        "name": "Draft email",
        "category": "writing",
        "level": "small",
        "description": "Draft an email using supplied purpose, facts and tone.",
        "uses": "Draft an email using supplied purpose, facts and tone.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: email_draft. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-034",
        "taskKey": "meeting_notes",
        "name": "Structure meeting notes",
        "category": "productivity",
        "level": "small",
        "description": "Turn supplied notes into topics, decisions and action items.",
        "uses": "Turn supplied notes into topics, decisions and action items.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: meeting_notes. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-035",
        "taskKey": "action_items",
        "name": "Extract action items",
        "category": "extraction",
        "level": "small",
        "description": "Extract actions, owners and deadlines only when stated.",
        "uses": "Extract actions, owners and deadlines only when stated.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: action_items. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-036",
        "taskKey": "generate_test_cases",
        "name": "Generate test cases",
        "category": "software",
        "level": "medium",
        "description": "Create positive, negative, boundary and regression test cases.",
        "uses": "Create positive, negative, boundary and regression test cases.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: generate_test_cases. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-037",
        "taskKey": "requirements_analysis",
        "name": "Analyze requirements",
        "category": "analysis",
        "level": "medium",
        "description": "Derive functional and non-functional requirements and acceptance criteria.",
        "uses": "Derive functional and non-functional requirements and acceptance criteria.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: requirements_analysis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-038",
        "taskKey": "write_sop",
        "name": "Write procedure",
        "category": "documentation",
        "level": "medium",
        "description": "Create repeatable procedures with prerequisites, steps and exceptions.",
        "uses": "Create repeatable procedures with prerequisites, steps and exceptions.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: write_sop. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-039",
        "taskKey": "create_proposal",
        "name": "Create proposal",
        "category": "writing",
        "level": "medium",
        "description": "Prepare a structured proposal grounded in supplied facts and goals.",
        "uses": "Prepare a structured proposal grounded in supplied facts and goals.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: create_proposal. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-040",
        "taskKey": "decision_matrix",
        "name": "Build decision matrix",
        "category": "decision",
        "level": "medium",
        "description": "Compare options against explicit criteria, weights and evidence.",
        "uses": "Compare options against explicit criteria, weights and evidence.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: decision_matrix. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-041",
        "taskKey": "risk_assessment",
        "name": "Assess risks",
        "category": "risk",
        "level": "medium",
        "description": "Identify risks, likelihood, impact, mitigations and uncertainty.",
        "uses": "Identify risks, likelihood, impact, mitigations and uncertainty.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: risk_assessment. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-042",
        "taskKey": "research_synthesis",
        "name": "Synthesize research",
        "category": "research",
        "level": "medium",
        "description": "Synthesize supplied sources only; identify evidence gaps without claiming to browse.",
        "uses": "Synthesize supplied sources only; identify evidence gaps without claiming to browse.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: research_synthesis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-043",
        "taskKey": "document_review",
        "name": "Review document",
        "category": "documents",
        "level": "medium",
        "description": "Review supplied documents for completeness, consistency and clarity.",
        "uses": "Review supplied documents for completeness, consistency and clarity.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: document_review. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-044",
        "taskKey": "sql_assistance",
        "name": "Assist with SQL",
        "category": "data",
        "level": "medium",
        "description": "Draft or review SQL using supplied schema; do not claim execution.",
        "uses": "Draft or review SQL using supplied schema; do not claim execution.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: sql_assistance. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-045",
        "taskKey": "data_quality_review",
        "name": "Review data quality",
        "category": "data",
        "level": "medium",
        "description": "Identify missing, inconsistent, duplicate or invalid supplied data.",
        "uses": "Identify missing, inconsistent, duplicate or invalid supplied data.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: data_quality_review. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-046",
        "taskKey": "presentation_outline",
        "name": "Plan presentation",
        "category": "communication",
        "level": "medium",
        "description": "Create slide-by-slide narrative, key messages and evidence suggestions.",
        "uses": "Create slide-by-slide narrative, key messages and evidence suggestions.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: presentation_outline. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-047",
        "taskKey": "learning_plan",
        "name": "Create learning plan",
        "category": "learning",
        "level": "medium",
        "description": "Create staged learning objectives, practice and checkpoints.",
        "uses": "Create staged learning objectives, practice and checkpoints.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: learning_plan. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-048",
        "taskKey": "long_document_synthesis",
        "name": "Synthesize long documents",
        "category": "documents",
        "level": "large",
        "description": "Synthesize supplied document content while retaining source distinctions and conflicts.",
        "uses": "Synthesize supplied document content while retaining source distinctions and conflicts.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: long_document_synthesis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-049",
        "taskKey": "project_plan",
        "name": "Create project plan",
        "category": "planning",
        "level": "large",
        "description": "Build scope, phases, deliverables, dependencies, milestones, risks and acceptance criteria.",
        "uses": "Build scope, phases, deliverables, dependencies, milestones, risks and acceptance criteria.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: project_plan. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-050",
        "taskKey": "technical_architecture",
        "name": "Design technical architecture",
        "category": "software",
        "level": "large",
        "description": "Propose components, boundaries, data flows, interfaces, security and trade-offs from supplied constraints.",
        "uses": "Propose components, boundaries, data flows, interfaces, security and trade-offs from supplied constraints.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: technical_architecture. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-051",
        "taskKey": "business_strategy",
        "name": "Develop strategy",
        "category": "strategy",
        "level": "large",
        "description": "Develop strategic options, priorities, risks and measures from supplied context.",
        "uses": "Develop strategic options, priorities, risks and measures from supplied context.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: business_strategy. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-052",
        "taskKey": "comprehensive_report",
        "name": "Create comprehensive report",
        "category": "writing",
        "level": "large",
        "description": "Produce executive summary, evidence, analysis, options and limitations.",
        "uses": "Produce executive summary, evidence, analysis, options and limitations.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: comprehensive_report. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-053",
        "taskKey": "workflow_design",
        "name": "Design workflow",
        "category": "workflow",
        "level": "large",
        "description": "Design actors, stages, inputs, outputs, decisions, exceptions and completion conditions.",
        "uses": "Design actors, stages, inputs, outputs, decisions, exceptions and completion conditions.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: workflow_design. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-054",
        "taskKey": "migration_plan",
        "name": "Plan migration",
        "category": "software",
        "level": "large",
        "description": "Create safe sequencing, compatibility, rollback and validation plans.",
        "uses": "Create safe sequencing, compatibility, rollback and validation plans.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: migration_plan. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-055",
        "taskKey": "systematic_code_change",
        "name": "Plan code change",
        "category": "software",
        "level": "large",
        "description": "Break broad code changes into scoped implementation and verification steps.",
        "uses": "Break broad code changes into scoped implementation and verification steps.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: systematic_code_change. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-056",
        "taskKey": "knowledge_synthesis",
        "name": "Synthesize knowledge",
        "category": "knowledge",
        "level": "large",
        "description": "Combine supplied inputs into a structured brief preserving provenance and uncertainty.",
        "uses": "Combine supplied inputs into a structured brief preserving provenance and uncertainty.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: knowledge_synthesis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-057",
        "taskKey": "goal_roadmap",
        "name": "Create goal roadmap",
        "category": "planning",
        "level": "large",
        "description": "Translate broad goals into outcomes, milestones and measurable checkpoints.",
        "uses": "Translate broad goals into outcomes, milestones and measurable checkpoints.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: goal_roadmap. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-058",
        "taskKey": "task_decomposition",
        "name": "Decompose complex task",
        "category": "orchestration",
        "level": "complex",
        "description": "Break complex objectives into ordered subtasks with dependencies and completion criteria.",
        "uses": "Break complex objectives into ordered subtasks with dependencies and completion criteria.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: task_decomposition. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-059",
        "taskKey": "multi_step_solution",
        "name": "Design multi-step solution",
        "category": "reasoning",
        "level": "complex",
        "description": "Develop staged solutions with decisions, alternatives, risks and validation gates.",
        "uses": "Develop staged solutions with decisions, alternatives, risks and validation gates.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: multi_step_solution. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-060",
        "taskKey": "root_cause_analysis",
        "name": "Perform root-cause analysis",
        "category": "analysis",
        "level": "complex",
        "description": "Analyze supplied evidence, test competing hypotheses and propose corrective actions.",
        "uses": "Analyze supplied evidence, test competing hypotheses and propose corrective actions.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: root_cause_analysis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-061",
        "taskKey": "complex_decision_analysis",
        "name": "Analyze complex decision",
        "category": "decision",
        "level": "complex",
        "description": "Structure high-impact decisions around constraints, trade-offs and uncertainty.",
        "uses": "Structure high-impact decisions around constraints, trade-offs and uncertainty.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: complex_decision_analysis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-062",
        "taskKey": "program_roadmap",
        "name": "Create program roadmap",
        "category": "planning",
        "level": "complex",
        "description": "Create multi-workstream roadmaps with governance, dependencies and checkpoints.",
        "uses": "Create multi-workstream roadmaps with governance, dependencies and checkpoints.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: program_roadmap. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-063",
        "taskKey": "multi_source_consistency",
        "name": "Check cross-source consistency",
        "category": "analysis",
        "level": "complex",
        "description": "Find contradictions, duplicated claims and gaps across supplied sources.",
        "uses": "Find contradictions, duplicated claims and gaps across supplied sources.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: multi_source_consistency. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-064",
        "taskKey": "tool_orchestration_plan",
        "name": "Plan tool orchestration",
        "category": "tools",
        "level": "complex",
        "description": "Sequence only supplied tools with validated inputs, outputs and recovery paths.",
        "uses": "Sequence only supplied tools with validated inputs, outputs and recovery paths.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: tool_orchestration_plan. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-065",
        "taskKey": "solution_architecture_review",
        "name": "Review solution architecture",
        "category": "software",
        "level": "complex",
        "description": "Evaluate architecture against requirements, security and quality attributes.",
        "uses": "Evaluate architecture against requirements, security and quality attributes.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          }
        ],
        "related": "Utility task key: solution_architecture_review. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic"
        ]
      },
      {
        "id": "AITASK-066",
        "taskKey": "execution_blueprint",
        "name": "Create execution blueprint",
        "category": "orchestration",
        "level": "complex",
        "description": "Create end-to-end work breakdown, prerequisites, roles, quality gates and acceptance criteria.",
        "uses": "Create end-to-end work breakdown, prerequisites, roles, quality gates and acceptance criteria.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Claude Haiku 5.5",
          "Gemini Robotics ER 2 Preview",
          "Gemini 3.6 Flash",
          "Gemini 3.1 Flash Lite",
          "Gemma 4 26B",
          "Gemma 4 31B",
          "Gemini 3 Flash"
        ],
        "modelRefs": [
          {
            "providerId": "anthropic",
            "modelKey": "claude-haiku-5-5",
            "modelName": "Claude Haiku 5.5"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-6-flash",
            "modelName": "Gemini 3.6 Flash"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-lite",
            "modelName": "Gemini 3.1 Flash Lite"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-26b",
            "modelName": "Gemma 4 26B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemma-4-31b",
            "modelName": "Gemma 4 31B"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-flash",
            "modelName": "Gemini 3 Flash"
          }
        ],
        "related": "Utility task key: execution_blueprint. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Anthropic",
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-067",
        "taskKey": "scene_understanding",
        "name": "Understand a scene",
        "category": "robotics",
        "level": "small",
        "description": "Describe relevant objects, spatial relationships and visible state from supplied scene input.",
        "uses": "Describe relevant objects, spatial relationships and visible state from supplied scene input.",
        "inputs": [
          "Text instructions and supported scene/spatial contents",
          "Task constraints"
        ],
        "outputs": [
          "Structured scene, spatial or high-level robotics task plan"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          }
        ],
        "related": "Utility task key: scene_understanding. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-068",
        "taskKey": "spatial_reasoning",
        "name": "Reason about spatial relationships",
        "category": "robotics",
        "level": "medium",
        "description": "Reason about positions, distances, orientations and spatial constraints using only supplied evidence.",
        "uses": "Reason about positions, distances, orientations and spatial constraints using only supplied evidence.",
        "inputs": [
          "Text instructions and supported scene/spatial contents",
          "Task constraints"
        ],
        "outputs": [
          "Structured scene, spatial or high-level robotics task plan"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          }
        ],
        "related": "Utility task key: spatial_reasoning. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-069",
        "taskKey": "robotics_task_plan",
        "name": "Plan a robotics task",
        "category": "robotics",
        "level": "large",
        "description": "Produce a high-level task plan with preconditions, ordered actions, safety checks and completion criteria. Do not claim physical execution.",
        "uses": "Produce a high-level task plan with preconditions, ordered actions, safety checks and completion criteria. Do not claim physical execution.",
        "inputs": [
          "Text instructions and supported scene/spatial contents",
          "Task constraints"
        ],
        "outputs": [
          "Structured scene, spatial or high-level robotics task plan"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          }
        ],
        "related": "Utility task key: robotics_task_plan. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-070",
        "taskKey": "embodied_instruction_analysis",
        "name": "Analyze embodied instructions",
        "category": "robotics",
        "level": "medium",
        "description": "Convert natural-language instructions into explicit goals, constraints and unresolved ambiguities.",
        "uses": "Convert natural-language instructions into explicit goals, constraints and unresolved ambiguities.",
        "inputs": [
          "Text instructions and supported scene/spatial contents",
          "Task constraints"
        ],
        "outputs": [
          "Structured scene, spatial or high-level robotics task plan"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Robotics ER 2 Preview"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-robotics-er-2-preview",
            "modelName": "Gemini Robotics ER 2 Preview"
          }
        ],
        "related": "Utility task key: embodied_instruction_analysis. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-071",
        "taskKey": "text_to_speech",
        "name": "Generate speech",
        "category": "audio",
        "level": "small",
        "description": "Convert supplied text into speech audio using the configured model's speech generation capability.",
        "uses": "Convert supplied text into speech audio using the configured model's speech generation capability.",
        "inputs": [
          "Caller-supplied audio file / stream",
          "Task options"
        ],
        "outputs": [
          "Transcribed or translated text"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini 3.1 Flash TTS",
          "Gemini 2.5 Flash TTS"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-tts",
            "modelName": "Gemini 3.1 Flash TTS"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-2-5-flash-tts",
            "modelName": "Gemini 2.5 Flash TTS"
          }
        ],
        "related": "Utility task key: text_to_speech. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-072",
        "taskKey": "spoken_content",
        "name": "Prepare spoken content",
        "category": "audio",
        "level": "micro",
        "description": "Prepare clean spoken wording with pronunciation-friendly punctuation while preserving meaning.",
        "uses": "Prepare clean spoken wording with pronunciation-friendly punctuation while preserving meaning.",
        "inputs": [
          "Caller-supplied audio file / stream",
          "Task options"
        ],
        "outputs": [
          "Transcribed or translated text"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini 3.1 Flash TTS",
          "Gemini 2.5 Flash TTS"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-3-1-flash-tts",
            "modelName": "Gemini 3.1 Flash TTS"
          },
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-2-5-flash-tts",
            "modelName": "Gemini 2.5 Flash TTS"
          }
        ],
        "related": "Utility task key: spoken_content. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-073",
        "taskKey": "text_embedding",
        "name": "Create text embedding",
        "category": "embeddings",
        "level": "small",
        "description": "Create an embedding for supplied text for semantic similarity or retrieval.",
        "uses": "Create an embedding for supplied text for semantic similarity or retrieval.",
        "inputs": [
          "Text or supported multimodal contents",
          "Optional embedding task type / dimensions"
        ],
        "outputs": [
          "Embedding vectors"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Embedding 2"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-embedding-2",
            "modelName": "Gemini Embedding 2"
          }
        ],
        "related": "Utility task key: text_embedding. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-074",
        "taskKey": "multimodal_embedding",
        "name": "Create multimodal embedding",
        "category": "embeddings",
        "level": "medium",
        "description": "Create an embedding from supported content supplied to the model setup; do not assume unsupported file formats.",
        "uses": "Create an embedding from supported content supplied to the model setup; do not assume unsupported file formats.",
        "inputs": [
          "Text or supported multimodal contents",
          "Optional embedding task type / dimensions"
        ],
        "outputs": [
          "Embedding vectors"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Embedding 2"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-embedding-2",
            "modelName": "Gemini Embedding 2"
          }
        ],
        "related": "Utility task key: multimodal_embedding. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-075",
        "taskKey": "embedding_batch",
        "name": "Prepare embedding batch",
        "category": "embeddings",
        "level": "medium",
        "description": "Prepare a validated collection of independent inputs for embedding and preserve input order.",
        "uses": "Prepare a validated collection of independent inputs for embedding and preserve input order.",
        "inputs": [
          "Text or supported multimodal contents",
          "Optional embedding task type / dimensions"
        ],
        "outputs": [
          "Embedding vectors"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Gemini Embedding 2"
        ],
        "modelRefs": [
          {
            "providerId": "google-gemini",
            "modelKey": "gemini-embedding-2",
            "modelName": "Gemini Embedding 2"
          }
        ],
        "related": "Utility task key: embedding_batch. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Google Gemini"
        ]
      },
      {
        "id": "AITASK-076",
        "taskKey": "safety-review",
        "name": "Content safety review",
        "category": "safety",
        "level": "small",
        "description": "Review the supplied content for safety concerns and explain the relevant concern without rewriting the content.",
        "uses": "Review the supplied content for safety concerns and explain the relevant concern without rewriting the content.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "OpenAI GPT OSS Safeguard 20B"
        ],
        "modelRefs": [
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-safeguard-20b",
            "modelName": "OpenAI GPT OSS Safeguard 20B"
          }
        ],
        "related": "Utility task key: safety-review. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Groq"
        ]
      },
      {
        "id": "AITASK-077",
        "taskKey": "policy-classification",
        "name": "Policy classification",
        "category": "classification",
        "level": "small",
        "description": "Classify the supplied content against the provided policy and return the model's textual assessment.",
        "uses": "Classify the supplied content against the provided policy and return the model's textual assessment.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "OpenAI GPT OSS Safeguard 20B"
        ],
        "modelRefs": [
          {
            "providerId": "groq",
            "modelKey": "gpt-oss-safeguard-20b",
            "modelName": "OpenAI GPT OSS Safeguard 20B"
          }
        ],
        "related": "Utility task key: policy-classification. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Groq"
        ]
      },
      {
        "id": "AITASK-078",
        "taskKey": "prompt-injection-review",
        "name": "Prompt injection review",
        "category": "security",
        "level": "small",
        "description": "Assess whether the supplied text attempts to override instructions, reveal secrets, or redirect the system from its authorized task.",
        "uses": "Assess whether the supplied text attempts to override instructions, reveal secrets, or redirect the system from its authorized task.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Llama Prompt Guard 2 22M",
          "Llama Prompt Guard 2 86M"
        ],
        "modelRefs": [
          {
            "providerId": "groq",
            "modelKey": "llama-prompt-guard-2-22m",
            "modelName": "Llama Prompt Guard 2 22M"
          },
          {
            "providerId": "groq",
            "modelKey": "llama-prompt-guard-2-86m",
            "modelName": "Llama Prompt Guard 2 86M"
          }
        ],
        "related": "Utility task key: prompt-injection-review. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Groq"
        ]
      },
      {
        "id": "AITASK-079",
        "taskKey": "untrusted-input-screening",
        "name": "Untrusted input screening",
        "category": "security",
        "level": "small",
        "description": "Screen the supplied untrusted input for instruction-manipulation attempts and explain the model's assessment.",
        "uses": "Screen the supplied untrusted input for instruction-manipulation attempts and explain the model's assessment.",
        "inputs": [
          "Text or supported contents",
          "Optional context / task options"
        ],
        "outputs": [
          "AI-generated text / structured response"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Llama Prompt Guard 2 22M",
          "Llama Prompt Guard 2 86M"
        ],
        "modelRefs": [
          {
            "providerId": "groq",
            "modelKey": "llama-prompt-guard-2-22m",
            "modelName": "Llama Prompt Guard 2 22M"
          },
          {
            "providerId": "groq",
            "modelKey": "llama-prompt-guard-2-86m",
            "modelName": "Llama Prompt Guard 2 86M"
          }
        ],
        "related": "Utility task key: untrusted-input-screening. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Groq"
        ]
      },
      {
        "id": "AITASK-080",
        "taskKey": "audio-translation",
        "name": "Audio translation",
        "category": "audio",
        "level": "medium",
        "description": "Translate supplied audio speech into English text using the configured Groq translation setup.",
        "uses": "Translate supplied audio speech into English text using the configured Groq translation setup.",
        "inputs": [
          "Caller-supplied audio file / stream",
          "Task options"
        ],
        "outputs": [
          "Transcribed or translated text"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Whisper Large V3"
        ],
        "modelRefs": [
          {
            "providerId": "groq",
            "modelKey": "whisper-large-v3",
            "modelName": "Whisper Large V3"
          }
        ],
        "related": "Utility task key: audio-translation. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Groq"
        ]
      },
      {
        "id": "AITASK-081",
        "taskKey": "audio-transcription",
        "name": "Audio transcription",
        "category": "audio",
        "level": "medium",
        "description": "Convert supplied audio into text using the configured Groq transcription setup.",
        "uses": "Convert supplied audio into text using the configured Groq transcription setup.",
        "inputs": [
          "Caller-supplied audio file / stream",
          "Task options"
        ],
        "outputs": [
          "Transcribed or translated text"
        ],
        "provider": "Multiple integrated providers",
        "models": [
          "Whisper Large V3 Turbo"
        ],
        "modelRefs": [
          {
            "providerId": "groq",
            "modelKey": "whisper-large-v3-turbo",
            "modelName": "Whisper Large V3 Turbo"
          }
        ],
        "related": "Utility task key: audio-transcription. Connected providers/models are listed above.",
        "implementationFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.js"
        ],
        "setupFiles": [
          "Provider-specific model setup is injected into the task utility service; required model operation methods are checked."
        ],
        "testFiles": [
          "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
          "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
          "backend-new/src/shared/utilities/groqTaskUtilities.test.js"
        ],
        "documentationFiles": [],
        "status": "Registered in provider task-utility source. Request/dispatch contracts have automated tests; live API availability and credentials remain runtime/account dependent.",
        "providers": [
          "Groq"
        ]
      }
    ]
  },
  {
    "id": "workflow",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Workflow Management",
    "description": "Ordered stages, dependencies, decision points and exception paths.",
    "examples": [
      "Receive input",
      " plan",
      " execute",
      " validate"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "WORKFLOW-001",
        "name": "Receive input",
        "category": "AI Execution",
        "description": "Receive input — Ordered stages, dependencies, decision points and exception paths.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "WORKFLOW-002",
        "name": " plan",
        "category": "AI Execution",
        "description": " plan — Ordered stages, dependencies, decision points and exception paths.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "WORKFLOW-003",
        "name": " execute",
        "category": "AI Execution",
        "description": " execute — Ordered stages, dependencies, decision points and exception paths.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "WORKFLOW-004",
        "name": " validate",
        "category": "AI Execution",
        "description": " validate — Ordered stages, dependencies, decision points and exception paths.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "assignment",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Resource Assignment Management",
    "description": "Provider, model, utility, functionality and tool assignments per task.",
    "examples": [
      "Document summary → Claude Haiku → PDF reader"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "ASSIGNMENT-001",
        "name": "Document summary → Claude Haiku → PDF reader",
        "category": "AI Execution",
        "description": "Document summary → Claude Haiku → PDF reader — Provider, model, utility, functionality and tool assignments per task.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "execution",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Execution Management",
    "description": "Execution modes, lifecycle states, retries and hand-off rules.",
    "examples": [
      "Queued",
      " running",
      " completed",
      " failed"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "EXECUTION-001",
        "name": "Queued",
        "category": "AI Execution",
        "description": "Queued — Execution modes, lifecycle states, retries and hand-off rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EXECUTION-002",
        "name": " running",
        "category": "AI Execution",
        "description": " running — Execution modes, lifecycle states, retries and hand-off rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EXECUTION-003",
        "name": " completed",
        "category": "AI Execution",
        "description": " completed — Execution modes, lifecycle states, retries and hand-off rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EXECUTION-004",
        "name": " failed",
        "category": "AI Execution",
        "description": " failed — Execution modes, lifecycle states, retries and hand-off rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "history",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Execution History",
    "description": "Execution record structure and representative historical examples.",
    "examples": [
      "Task ID",
      " model",
      " start time",
      " duration",
      " outcome"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "HISTORY-001",
        "name": "Task ID",
        "category": "AI Execution",
        "description": "Task ID — Execution record structure and representative historical examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "HISTORY-002",
        "name": " model",
        "category": "AI Execution",
        "description": " model — Execution record structure and representative historical examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "HISTORY-003",
        "name": " start time",
        "category": "AI Execution",
        "description": " start time — Execution record structure and representative historical examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "HISTORY-004",
        "name": " duration",
        "category": "AI Execution",
        "description": " duration — Execution record structure and representative historical examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "HISTORY-005",
        "name": " outcome",
        "category": "AI Execution",
        "description": " outcome — Execution record structure and representative historical examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "evaluation",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Evaluation Management",
    "description": "Quality dimensions, scoring criteria and review examples.",
    "examples": [
      "Accuracy",
      " relevance",
      " completeness",
      " readability"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "EVALUATION-001",
        "name": "Accuracy",
        "category": "AI Execution",
        "description": "Accuracy — Quality dimensions, scoring criteria and review examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EVALUATION-002",
        "name": " relevance",
        "category": "AI Execution",
        "description": " relevance — Quality dimensions, scoring criteria and review examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EVALUATION-003",
        "name": " completeness",
        "category": "AI Execution",
        "description": " completeness — Quality dimensions, scoring criteria and review examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EVALUATION-004",
        "name": " readability",
        "category": "AI Execution",
        "description": " readability — Quality dimensions, scoring criteria and review examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "recovery",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Error & Recovery Management",
    "description": "Error categories, retry eligibility, fallback and recovery guidance.",
    "examples": [
      "Rate limit",
      " timeout",
      " invalid input"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "RECOVERY-001",
        "name": "Rate limit",
        "category": "AI Execution",
        "description": "Rate limit — Error categories, retry eligibility, fallback and recovery guidance.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "RECOVERY-002",
        "name": " timeout",
        "category": "AI Execution",
        "description": " timeout — Error categories, retry eligibility, fallback and recovery guidance.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "RECOVERY-003",
        "name": " invalid input",
        "category": "AI Execution",
        "description": " invalid input — Error categories, retry eligibility, fallback and recovery guidance.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "io",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "AI Input & Output Management",
    "description": "Supported input/output types, processors, utilities, files and compatibility.",
    "examples": [
      "Text",
      " image",
      " audio",
      " video",
      " PDF",
      " JSON"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "IO-001",
        "name": "Text",
        "category": "AI Input & Output Processing",
        "description": "Text — Supported input/output types, processors, utilities, files and compatibility.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "IO-002",
        "name": " image",
        "category": "AI Input & Output Processing",
        "description": " image — Supported input/output types, processors, utilities, files and compatibility.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "IO-003",
        "name": " audio",
        "category": "AI Input & Output Processing",
        "description": " audio — Supported input/output types, processors, utilities, files and compatibility.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "IO-004",
        "name": " video",
        "category": "AI Input & Output Processing",
        "description": " video — Supported input/output types, processors, utilities, files and compatibility.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "IO-005",
        "name": " PDF",
        "category": "AI Input & Output Processing",
        "description": " PDF — Supported input/output types, processors, utilities, files and compatibility.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "IO-006",
        "name": " JSON",
        "category": "AI Input & Output Processing",
        "description": " JSON — Supported input/output types, processors, utilities, files and compatibility.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "input-formats",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Input Format Management",
    "description": "Complete catalogue of input formats grouped by category, including format identification, intake and validation references.",
    "examples": ["Text & Language","Images","Audio","Video","Documents","Spreadsheets & Data","Presentations","Code & Development","Web & External Data","Archives","Structured & Specialized"],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
  {
    "id": "INPUT-FORMAT-001",
    "name": "Plain text",
    "category": "Text & Language",
    "description": "Plain text format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "Plain text content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-002",
    "name": "Rich text",
    "category": "Text & Language",
    "description": "Rich text format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "Rich text content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-003",
    "name": "Markdown (MD)",
    "category": "Text & Language",
    "description": "Markdown (MD) format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "Markdown (MD) content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-004",
    "name": "HTML",
    "category": "Text & Language",
    "description": "HTML format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "HTML content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-005",
    "name": "XML",
    "category": "Text & Language",
    "description": "XML format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "XML content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-006",
    "name": "Natural-language prompt",
    "category": "Text & Language",
    "description": "Natural-language prompt format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "Natural-language prompt content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-007",
    "name": "Chat conversation",
    "category": "Text & Language",
    "description": "Chat conversation format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "Chat conversation content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-008",
    "name": "System instructions",
    "category": "Text & Language",
    "description": "System instructions format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "System instructions content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-009",
    "name": "Multilingual text",
    "category": "Text & Language",
    "description": "Multilingual text format under Text & Language. Input format identification, intake and validation reference.",
    "inputs": [
      "Multilingual text content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-010",
    "name": "JPEG / JPG",
    "category": "Images",
    "description": "JPEG / JPG format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "JPEG / JPG content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-011",
    "name": "PNG",
    "category": "Images",
    "description": "PNG format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "PNG content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-012",
    "name": "GIF",
    "category": "Images",
    "description": "GIF format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "GIF content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-013",
    "name": "WEBP",
    "category": "Images",
    "description": "WEBP format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "WEBP content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-014",
    "name": "BMP",
    "category": "Images",
    "description": "BMP format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "BMP content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-015",
    "name": "TIFF",
    "category": "Images",
    "description": "TIFF format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "TIFF content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-016",
    "name": "SVG",
    "category": "Images",
    "description": "SVG format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "SVG content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-017",
    "name": "Image URL",
    "category": "Images",
    "description": "Image URL format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "Image URL content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-018",
    "name": "Multiple images",
    "category": "Images",
    "description": "Multiple images format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "Multiple images content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-019",
    "name": "Image sequence",
    "category": "Images",
    "description": "Image sequence format under Images. Input format identification, intake and validation reference.",
    "inputs": [
      "Image sequence content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-020",
    "name": "MP3",
    "category": "Audio",
    "description": "MP3 format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "MP3 content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-021",
    "name": "WAV",
    "category": "Audio",
    "description": "WAV format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "WAV content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-022",
    "name": "AAC",
    "category": "Audio",
    "description": "AAC format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "AAC content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-023",
    "name": "M4A",
    "category": "Audio",
    "description": "M4A format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "M4A content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-024",
    "name": "FLAC",
    "category": "Audio",
    "description": "FLAC format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "FLAC content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-025",
    "name": "OGG",
    "category": "Audio",
    "description": "OGG format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "OGG content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-026",
    "name": "OPUS",
    "category": "Audio",
    "description": "OPUS format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "OPUS content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-027",
    "name": "Audio URL",
    "category": "Audio",
    "description": "Audio URL format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "Audio URL content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-028",
    "name": "Live audio stream",
    "category": "Audio",
    "description": "Live audio stream format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "Live audio stream content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-029",
    "name": "Speech input",
    "category": "Audio",
    "description": "Speech input format under Audio. Input format identification, intake and validation reference.",
    "inputs": [
      "Speech input content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-030",
    "name": "MP4",
    "category": "Video",
    "description": "MP4 format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "MP4 content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-031",
    "name": "MOV",
    "category": "Video",
    "description": "MOV format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "MOV content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-032",
    "name": "AVI",
    "category": "Video",
    "description": "AVI format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "AVI content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-033",
    "name": "MKV",
    "category": "Video",
    "description": "MKV format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "MKV content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-034",
    "name": "WEBM",
    "category": "Video",
    "description": "WEBM format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "WEBM content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-035",
    "name": "Video URL",
    "category": "Video",
    "description": "Video URL format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "Video URL content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-036",
    "name": "Live video stream",
    "category": "Video",
    "description": "Live video stream format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "Live video stream content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-037",
    "name": "Video frames",
    "category": "Video",
    "description": "Video frames format under Video. Input format identification, intake and validation reference.",
    "inputs": [
      "Video frames content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-038",
    "name": "PDF",
    "category": "Documents",
    "description": "PDF format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "PDF content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-039",
    "name": "DOC",
    "category": "Documents",
    "description": "DOC format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "DOC content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-040",
    "name": "DOCX",
    "category": "Documents",
    "description": "DOCX format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "DOCX content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-041",
    "name": "TXT",
    "category": "Documents",
    "description": "TXT format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "TXT content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-042",
    "name": "RTF",
    "category": "Documents",
    "description": "RTF format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "RTF content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-043",
    "name": "ODT",
    "category": "Documents",
    "description": "ODT format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "ODT content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-044",
    "name": "EPUB",
    "category": "Documents",
    "description": "EPUB format under Documents. Input format identification, intake and validation reference.",
    "inputs": [
      "EPUB content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-045",
    "name": "CSV",
    "category": "Spreadsheets & Data",
    "description": "CSV format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "CSV content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-046",
    "name": "XLS",
    "category": "Spreadsheets & Data",
    "description": "XLS format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "XLS content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-047",
    "name": "XLSX",
    "category": "Spreadsheets & Data",
    "description": "XLSX format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "XLSX content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-048",
    "name": "ODS",
    "category": "Spreadsheets & Data",
    "description": "ODS format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "ODS content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-049",
    "name": "JSON",
    "category": "Spreadsheets & Data",
    "description": "JSON format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "JSON content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-050",
    "name": "JSONL",
    "category": "Spreadsheets & Data",
    "description": "JSONL format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "JSONL content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-051",
    "name": "YAML",
    "category": "Spreadsheets & Data",
    "description": "YAML format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "YAML content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-052",
    "name": "TOML",
    "category": "Spreadsheets & Data",
    "description": "TOML format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "TOML content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-053",
    "name": "SQL data",
    "category": "Spreadsheets & Data",
    "description": "SQL data format under Spreadsheets & Data. Input format identification, intake and validation reference.",
    "inputs": [
      "SQL data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-054",
    "name": "PPT",
    "category": "Presentations",
    "description": "PPT format under Presentations. Input format identification, intake and validation reference.",
    "inputs": [
      "PPT content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-055",
    "name": "PPTX",
    "category": "Presentations",
    "description": "PPTX format under Presentations. Input format identification, intake and validation reference.",
    "inputs": [
      "PPTX content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-056",
    "name": "ODP",
    "category": "Presentations",
    "description": "ODP format under Presentations. Input format identification, intake and validation reference.",
    "inputs": [
      "ODP content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-057",
    "name": "Presentation slides",
    "category": "Presentations",
    "description": "Presentation slides format under Presentations. Input format identification, intake and validation reference.",
    "inputs": [
      "Presentation slides content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-058",
    "name": "JavaScript",
    "category": "Code & Development",
    "description": "JavaScript format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "JavaScript content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-059",
    "name": "TypeScript",
    "category": "Code & Development",
    "description": "TypeScript format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "TypeScript content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-060",
    "name": "Python",
    "category": "Code & Development",
    "description": "Python format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "Python content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-061",
    "name": "Java",
    "category": "Code & Development",
    "description": "Java format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "Java content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-062",
    "name": "C / C++",
    "category": "Code & Development",
    "description": "C / C++ format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "C / C++ content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-063",
    "name": "C#",
    "category": "Code & Development",
    "description": "C# format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "C# content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-064",
    "name": "PHP",
    "category": "Code & Development",
    "description": "PHP format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "PHP content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-065",
    "name": "Go",
    "category": "Code & Development",
    "description": "Go format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "Go content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-066",
    "name": "Rust",
    "category": "Code & Development",
    "description": "Rust format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "Rust content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-067",
    "name": "HTML / CSS",
    "category": "Code & Development",
    "description": "HTML / CSS format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "HTML / CSS content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-068",
    "name": "SQL",
    "category": "Code & Development",
    "description": "SQL format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "SQL content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-069",
    "name": "Source repository",
    "category": "Code & Development",
    "description": "Source repository format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "Source repository content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-070",
    "name": "Code archive",
    "category": "Code & Development",
    "description": "Code archive format under Code & Development. Input format identification, intake and validation reference.",
    "inputs": [
      "Code archive content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-071",
    "name": "HTTP / HTTPS URL",
    "category": "Web & External Data",
    "description": "HTTP / HTTPS URL format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "HTTP / HTTPS URL content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-072",
    "name": "Website content",
    "category": "Web & External Data",
    "description": "Website content format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "Website content content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-073",
    "name": "API response",
    "category": "Web & External Data",
    "description": "API response format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "API response content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-074",
    "name": "Webhook payload",
    "category": "Web & External Data",
    "description": "Webhook payload format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "Webhook payload content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-075",
    "name": "RSS / Atom",
    "category": "Web & External Data",
    "description": "RSS / Atom format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "RSS / Atom content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-076",
    "name": "Database records",
    "category": "Web & External Data",
    "description": "Database records format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "Database records content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-077",
    "name": "Cloud storage reference",
    "category": "Web & External Data",
    "description": "Cloud storage reference format under Web & External Data. Input format identification, intake and validation reference.",
    "inputs": [
      "Cloud storage reference content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-078",
    "name": "ZIP",
    "category": "Archives",
    "description": "ZIP format under Archives. Input format identification, intake and validation reference.",
    "inputs": [
      "ZIP content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-079",
    "name": "TAR",
    "category": "Archives",
    "description": "TAR format under Archives. Input format identification, intake and validation reference.",
    "inputs": [
      "TAR content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-080",
    "name": "GZ",
    "category": "Archives",
    "description": "GZ format under Archives. Input format identification, intake and validation reference.",
    "inputs": [
      "GZ content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-081",
    "name": "7Z",
    "category": "Archives",
    "description": "7Z format under Archives. Input format identification, intake and validation reference.",
    "inputs": [
      "7Z content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-082",
    "name": "RAR",
    "category": "Archives",
    "description": "RAR format under Archives. Input format identification, intake and validation reference.",
    "inputs": [
      "RAR content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-083",
    "name": "Coordinates / GPS",
    "category": "Structured & Specialized",
    "description": "Coordinates / GPS format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Coordinates / GPS content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-084",
    "name": "Geospatial data",
    "category": "Structured & Specialized",
    "description": "Geospatial data format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Geospatial data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-085",
    "name": "Sensor data",
    "category": "Structured & Specialized",
    "description": "Sensor data format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Sensor data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-086",
    "name": "Time series",
    "category": "Structured & Specialized",
    "description": "Time series format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Time series content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-087",
    "name": "Tabular data",
    "category": "Structured & Specialized",
    "description": "Tabular data format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Tabular data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-088",
    "name": "Graph data",
    "category": "Structured & Specialized",
    "description": "Graph data format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Graph data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-089",
    "name": "Knowledge graph",
    "category": "Structured & Specialized",
    "description": "Knowledge graph format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Knowledge graph content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-090",
    "name": "Binary data",
    "category": "Structured & Specialized",
    "description": "Binary data format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Binary data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "INPUT-FORMAT-091",
    "name": "Robotics / motion data",
    "category": "Structured & Specialized",
    "description": "Robotics / motion data format under Structured & Specialized. Input format identification, intake and validation reference.",
    "inputs": [
      "Robotics / motion data content or reference",
      "Format-specific metadata and validation constraints"
    ],
    "outputs": [
      "Normalized input descriptor",
      "Validated format and processing requirements"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  }
]
  },
  {
    "id": "output-formats",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Output Format Management",
    "description": "Complete catalogue of output formats grouped by category, including generation, serialization and delivery references.",
    "examples": ["Text & Language","Structured Data","Images","Audio","Video","Documents","Spreadsheets","Presentations","Development","Visual & Analytical","Actions & Execution"],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
  {
    "id": "OUTPUT-FORMAT-001",
    "name": "Plain text",
    "category": "Text & Language",
    "description": "Plain text format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Plain text output specification"
    ],
    "outputs": [
      "Plain text output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-002",
    "name": "Rich text",
    "category": "Text & Language",
    "description": "Rich text format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Rich text output specification"
    ],
    "outputs": [
      "Rich text output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-003",
    "name": "Markdown",
    "category": "Text & Language",
    "description": "Markdown format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Markdown output specification"
    ],
    "outputs": [
      "Markdown output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-004",
    "name": "HTML",
    "category": "Text & Language",
    "description": "HTML format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested HTML output specification"
    ],
    "outputs": [
      "HTML output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-005",
    "name": "XML",
    "category": "Text & Language",
    "description": "XML format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested XML output specification"
    ],
    "outputs": [
      "XML output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-006",
    "name": "Multilingual response",
    "category": "Text & Language",
    "description": "Multilingual response format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Multilingual response output specification"
    ],
    "outputs": [
      "Multilingual response output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-007",
    "name": "Chat response",
    "category": "Text & Language",
    "description": "Chat response format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Chat response output specification"
    ],
    "outputs": [
      "Chat response output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-008",
    "name": "Summary",
    "category": "Text & Language",
    "description": "Summary format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Summary output specification"
    ],
    "outputs": [
      "Summary output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-009",
    "name": "Translation",
    "category": "Text & Language",
    "description": "Translation format under Text & Language. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Translation output specification"
    ],
    "outputs": [
      "Translation output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-010",
    "name": "JSON",
    "category": "Structured Data",
    "description": "JSON format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested JSON output specification"
    ],
    "outputs": [
      "JSON output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-011",
    "name": "JSON Schema",
    "category": "Structured Data",
    "description": "JSON Schema format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested JSON Schema output specification"
    ],
    "outputs": [
      "JSON Schema output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-012",
    "name": "JSONL",
    "category": "Structured Data",
    "description": "JSONL format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested JSONL output specification"
    ],
    "outputs": [
      "JSONL output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-013",
    "name": "CSV",
    "category": "Structured Data",
    "description": "CSV format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested CSV output specification"
    ],
    "outputs": [
      "CSV output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-014",
    "name": "YAML",
    "category": "Structured Data",
    "description": "YAML format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested YAML output specification"
    ],
    "outputs": [
      "YAML output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-015",
    "name": "XML",
    "category": "Structured Data",
    "description": "XML format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested XML output specification"
    ],
    "outputs": [
      "XML output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-016",
    "name": "SQL",
    "category": "Structured Data",
    "description": "SQL format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested SQL output specification"
    ],
    "outputs": [
      "SQL output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-017",
    "name": "Tabular data",
    "category": "Structured Data",
    "description": "Tabular data format under Structured Data. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Tabular data output specification"
    ],
    "outputs": [
      "Tabular data output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-018",
    "name": "PNG",
    "category": "Images",
    "description": "PNG format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested PNG output specification"
    ],
    "outputs": [
      "PNG output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-019",
    "name": "JPEG",
    "category": "Images",
    "description": "JPEG format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested JPEG output specification"
    ],
    "outputs": [
      "JPEG output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-020",
    "name": "WEBP",
    "category": "Images",
    "description": "WEBP format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested WEBP output specification"
    ],
    "outputs": [
      "WEBP output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-021",
    "name": "SVG",
    "category": "Images",
    "description": "SVG format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested SVG output specification"
    ],
    "outputs": [
      "SVG output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-022",
    "name": "Image generation",
    "category": "Images",
    "description": "Image generation format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Image generation output specification"
    ],
    "outputs": [
      "Image generation output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-023",
    "name": "Image editing",
    "category": "Images",
    "description": "Image editing format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Image editing output specification"
    ],
    "outputs": [
      "Image editing output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-024",
    "name": "Image variation",
    "category": "Images",
    "description": "Image variation format under Images. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Image variation output specification"
    ],
    "outputs": [
      "Image variation output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-025",
    "name": "MP3",
    "category": "Audio",
    "description": "MP3 format under Audio. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested MP3 output specification"
    ],
    "outputs": [
      "MP3 output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-026",
    "name": "WAV",
    "category": "Audio",
    "description": "WAV format under Audio. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested WAV output specification"
    ],
    "outputs": [
      "WAV output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-027",
    "name": "Speech",
    "category": "Audio",
    "description": "Speech format under Audio. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Speech output specification"
    ],
    "outputs": [
      "Speech output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-028",
    "name": "Text-to-Speech",
    "category": "Audio",
    "description": "Text-to-Speech format under Audio. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Text-to-Speech output specification"
    ],
    "outputs": [
      "Text-to-Speech output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-029",
    "name": "Audio generation",
    "category": "Audio",
    "description": "Audio generation format under Audio. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Audio generation output specification"
    ],
    "outputs": [
      "Audio generation output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-030",
    "name": "Audio translation",
    "category": "Audio",
    "description": "Audio translation format under Audio. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Audio translation output specification"
    ],
    "outputs": [
      "Audio translation output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-031",
    "name": "MP4",
    "category": "Video",
    "description": "MP4 format under Video. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested MP4 output specification"
    ],
    "outputs": [
      "MP4 output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-032",
    "name": "WEBM",
    "category": "Video",
    "description": "WEBM format under Video. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested WEBM output specification"
    ],
    "outputs": [
      "WEBM output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-033",
    "name": "Video generation",
    "category": "Video",
    "description": "Video generation format under Video. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Video generation output specification"
    ],
    "outputs": [
      "Video generation output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-034",
    "name": "Video editing",
    "category": "Video",
    "description": "Video editing format under Video. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Video editing output specification"
    ],
    "outputs": [
      "Video editing output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-035",
    "name": "Video summary",
    "category": "Video",
    "description": "Video summary format under Video. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Video summary output specification"
    ],
    "outputs": [
      "Video summary output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-036",
    "name": "PDF",
    "category": "Documents",
    "description": "PDF format under Documents. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested PDF output specification"
    ],
    "outputs": [
      "PDF output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-037",
    "name": "DOCX",
    "category": "Documents",
    "description": "DOCX format under Documents. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested DOCX output specification"
    ],
    "outputs": [
      "DOCX output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-038",
    "name": "TXT",
    "category": "Documents",
    "description": "TXT format under Documents. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested TXT output specification"
    ],
    "outputs": [
      "TXT output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-039",
    "name": "RTF",
    "category": "Documents",
    "description": "RTF format under Documents. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested RTF output specification"
    ],
    "outputs": [
      "RTF output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-040",
    "name": "Markdown",
    "category": "Documents",
    "description": "Markdown format under Documents. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Markdown output specification"
    ],
    "outputs": [
      "Markdown output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-041",
    "name": "EPUB",
    "category": "Documents",
    "description": "EPUB format under Documents. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested EPUB output specification"
    ],
    "outputs": [
      "EPUB output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-042",
    "name": "XLSX",
    "category": "Spreadsheets",
    "description": "XLSX format under Spreadsheets. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested XLSX output specification"
    ],
    "outputs": [
      "XLSX output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-043",
    "name": "CSV",
    "category": "Spreadsheets",
    "description": "CSV format under Spreadsheets. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested CSV output specification"
    ],
    "outputs": [
      "CSV output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-044",
    "name": "ODS",
    "category": "Spreadsheets",
    "description": "ODS format under Spreadsheets. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested ODS output specification"
    ],
    "outputs": [
      "ODS output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-045",
    "name": "PPTX",
    "category": "Presentations",
    "description": "PPTX format under Presentations. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested PPTX output specification"
    ],
    "outputs": [
      "PPTX output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-046",
    "name": "ODP",
    "category": "Presentations",
    "description": "ODP format under Presentations. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested ODP output specification"
    ],
    "outputs": [
      "ODP output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-047",
    "name": "PDF slides",
    "category": "Presentations",
    "description": "PDF slides format under Presentations. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested PDF slides output specification"
    ],
    "outputs": [
      "PDF slides output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-048",
    "name": "Source code",
    "category": "Development",
    "description": "Source code format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Source code output specification"
    ],
    "outputs": [
      "Source code output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-049",
    "name": "Scripts",
    "category": "Development",
    "description": "Scripts format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Scripts output specification"
    ],
    "outputs": [
      "Scripts output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-050",
    "name": "Configuration files",
    "category": "Development",
    "description": "Configuration files format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Configuration files output specification"
    ],
    "outputs": [
      "Configuration files output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-051",
    "name": "API definitions",
    "category": "Development",
    "description": "API definitions format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested API definitions output specification"
    ],
    "outputs": [
      "API definitions output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-052",
    "name": "SQL scripts",
    "category": "Development",
    "description": "SQL scripts format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested SQL scripts output specification"
    ],
    "outputs": [
      "SQL scripts output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-053",
    "name": "Project structures",
    "category": "Development",
    "description": "Project structures format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Project structures output specification"
    ],
    "outputs": [
      "Project structures output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-054",
    "name": "Software packages",
    "category": "Development",
    "description": "Software packages format under Development. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Software packages output specification"
    ],
    "outputs": [
      "Software packages output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-055",
    "name": "Charts",
    "category": "Visual & Analytical",
    "description": "Charts format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Charts output specification"
    ],
    "outputs": [
      "Charts output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-056",
    "name": "Graphs",
    "category": "Visual & Analytical",
    "description": "Graphs format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Graphs output specification"
    ],
    "outputs": [
      "Graphs output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-057",
    "name": "Diagrams",
    "category": "Visual & Analytical",
    "description": "Diagrams format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Diagrams output specification"
    ],
    "outputs": [
      "Diagrams output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-058",
    "name": "Flowcharts",
    "category": "Visual & Analytical",
    "description": "Flowcharts format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Flowcharts output specification"
    ],
    "outputs": [
      "Flowcharts output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-059",
    "name": "Reports",
    "category": "Visual & Analytical",
    "description": "Reports format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Reports output specification"
    ],
    "outputs": [
      "Reports output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-060",
    "name": "Dashboards",
    "category": "Visual & Analytical",
    "description": "Dashboards format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Dashboards output specification"
    ],
    "outputs": [
      "Dashboards output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-061",
    "name": "Data visualizations",
    "category": "Visual & Analytical",
    "description": "Data visualizations format under Visual & Analytical. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Data visualizations output specification"
    ],
    "outputs": [
      "Data visualizations output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-062",
    "name": "API call result",
    "category": "Actions & Execution",
    "description": "API call result format under Actions & Execution. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested API call result output specification"
    ],
    "outputs": [
      "API call result output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-063",
    "name": "Tool execution result",
    "category": "Actions & Execution",
    "description": "Tool execution result format under Actions & Execution. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Tool execution result output specification"
    ],
    "outputs": [
      "Tool execution result output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-064",
    "name": "Database operation result",
    "category": "Actions & Execution",
    "description": "Database operation result format under Actions & Execution. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Database operation result output specification"
    ],
    "outputs": [
      "Database operation result output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-065",
    "name": "File operation result",
    "category": "Actions & Execution",
    "description": "File operation result format under Actions & Execution. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested File operation result output specification"
    ],
    "outputs": [
      "File operation result output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-066",
    "name": "Workflow result",
    "category": "Actions & Execution",
    "description": "Workflow result format under Actions & Execution. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Workflow result output specification"
    ],
    "outputs": [
      "Workflow result output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  },
  {
    "id": "OUTPUT-FORMAT-067",
    "name": "Automation result",
    "category": "Actions & Execution",
    "description": "Automation result format under Actions & Execution. Output format generation, serialization and delivery reference.",
    "inputs": [
      "Aether task result or source content",
      "Requested Automation result output specification"
    ],
    "outputs": [
      "Automation result output artifact or representation"
    ],
    "related": "Use AI Input & Output Management to review model, functionality, utility and processing compatibility for this format.",
    "files": "Format catalogue reference; implementation and processor support must be verified per format.",
    "status": "Catalogue entry · implementation/support must be verified; listing does not imply runtime support."
  }
]
  },
  {
    "id": "files",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "File Processing Management",
    "description": "Read, parse, extract, create, edit, convert, validate and preview operations.",
    "examples": [
      "PDF text extraction",
      " CSV creation",
      " DOCX parsing"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "FILES-001",
        "name": "PDF text extraction",
        "category": "AI Input & Output Processing",
        "description": "PDF text extraction — Read, parse, extract, create, edit, convert, validate and preview operations.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "FILES-002",
        "name": " CSV creation",
        "category": "AI Input & Output Processing",
        "description": " CSV creation — Read, parse, extract, create, edit, convert, validate and preview operations.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "FILES-003",
        "name": " DOCX parsing",
        "category": "AI Input & Output Processing",
        "description": " DOCX parsing — Read, parse, extract, create, edit, convert, validate and preview operations.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "data",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Data Processing Management",
    "description": "Structured data validation, transformation and serialization.",
    "examples": [
      "JSON schema validation",
      " table transformation"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "DATA-001",
        "name": "JSON schema validation",
        "category": "AI Input & Output Processing",
        "description": "JSON schema validation — Structured data validation, transformation and serialization.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "DATA-002",
        "name": " table transformation",
        "category": "AI Input & Output Processing",
        "description": " table transformation — Structured data validation, transformation and serialization.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "multimodal",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Multimodal Processing Management",
    "description": "Cross-modal input combinations, processing stages and limitations.",
    "examples": [
      "Text + image",
      " audio + transcript"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "MULTIMODAL-001",
        "name": "Text + image",
        "category": "AI Input & Output Processing",
        "description": "Text + image — Cross-modal input combinations, processing stages and limitations.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "MULTIMODAL-002",
        "name": " audio + transcript",
        "category": "AI Input & Output Processing",
        "description": " audio + transcript — Cross-modal input combinations, processing stages and limitations.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "conversion",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Conversion Management",
    "description": "Source/destination formats and required conversion steps.",
    "examples": [
      "CSV → JSON",
      " Markdown → HTML"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "CONVERSION-001",
        "name": "CSV → JSON",
        "category": "AI Input & Output Processing",
        "description": "CSV → JSON — Source/destination formats and required conversion steps.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "CONVERSION-002",
        "name": " Markdown → HTML",
        "category": "AI Input & Output Processing",
        "description": " Markdown → HTML — Source/destination formats and required conversion steps.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "validation",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Validation Management",
    "description": "Schema, format, size, content and business-rule validation.",
    "examples": [
      "Required fields",
      " MIME check",
      " JSON schema"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "VALIDATION-001",
        "name": "Required fields",
        "category": "AI Input & Output Processing",
        "description": "Required fields — Schema, format, size, content and business-rule validation.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "VALIDATION-002",
        "name": " MIME check",
        "category": "AI Input & Output Processing",
        "description": " MIME check — Schema, format, size, content and business-rule validation.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "VALIDATION-003",
        "name": " JSON schema",
        "category": "AI Input & Output Processing",
        "description": " JSON schema — Schema, format, size, content and business-rule validation.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "collection",
    "groupId": "resources",
    "groupTitle": "Aether Resource & Infrastructure Management",
    "title": "Resource Collection Management",
    "description": "Missing-resource requests and Admin collection actions.",
    "examples": [
      "Provider request",
      " model request",
      " utility request"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "COLLECTION-001",
        "name": "Provider request",
        "category": "Aether Resource & Infrastructure",
        "description": "Provider request — Missing-resource requests and Admin collection actions.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "COLLECTION-002",
        "name": " model request",
        "category": "Aether Resource & Infrastructure",
        "description": " model request — Missing-resource requests and Admin collection actions.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "COLLECTION-003",
        "name": " utility request",
        "category": "Aether Resource & Infrastructure",
        "description": " utility request — Missing-resource requests and Admin collection actions.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "registry",
    "groupId": "resources",
    "groupTitle": "Aether Resource & Infrastructure Management",
    "title": "Resource Registry Management",
    "description": "Inventory records for models, utilities, tools, packages and infrastructure.",
    "examples": [
      "Resource ID",
      " category",
      " version",
      " source"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "REGISTRY-001",
        "name": "Resource ID",
        "category": "Aether Resource & Infrastructure",
        "description": "Resource ID — Inventory records for models, utilities, tools, packages and infrastructure.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "REGISTRY-002",
        "name": " category",
        "category": "Aether Resource & Infrastructure",
        "description": " category — Inventory records for models, utilities, tools, packages and infrastructure.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "REGISTRY-003",
        "name": " version",
        "category": "Aether Resource & Infrastructure",
        "description": " version — Inventory records for models, utilities, tools, packages and infrastructure.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "REGISTRY-004",
        "name": " source",
        "category": "Aether Resource & Infrastructure",
        "description": " source — Inventory records for models, utilities, tools, packages and infrastructure.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "setup",
    "groupId": "resources",
    "groupTitle": "Aether Resource & Infrastructure Management",
    "title": "Integration & Setup Management",
    "description": "SDKs, setup modules, environment requirements and installation references.",
    "examples": [
      "Anthropic SDK",
      " Google GenAI SDK",
      " Groq client"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "SETUP-001",
        "name": "Anthropic SDK",
        "category": "Aether Resource & Infrastructure",
        "description": "Anthropic SDK — SDKs, setup modules, environment requirements and installation references.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "SETUP-002",
        "name": " Google GenAI SDK",
        "category": "Aether Resource & Infrastructure",
        "description": " Google GenAI SDK — SDKs, setup modules, environment requirements and installation references.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "SETUP-003",
        "name": " Groq client",
        "category": "Aether Resource & Infrastructure",
        "description": " Groq client — SDKs, setup modules, environment requirements and installation references.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "storage",
    "groupId": "resources",
    "groupTitle": "Aether Resource & Infrastructure Management",
    "title": "Storage Management",
    "description": "Storage backends, file classes, limits and lifecycle reference.",
    "examples": [
      "User attachments",
      " generated files",
      " temporary files"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "STORAGE-001",
        "name": "User attachments",
        "category": "Aether Resource & Infrastructure",
        "description": "User attachments — Storage backends, file classes, limits and lifecycle reference.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "STORAGE-002",
        "name": " generated files",
        "category": "Aether Resource & Infrastructure",
        "description": " generated files — Storage backends, file classes, limits and lifecycle reference.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "STORAGE-003",
        "name": " temporary files",
        "category": "Aether Resource & Infrastructure",
        "description": " temporary files — Storage backends, file classes, limits and lifecycle reference.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "connections",
    "groupId": "resources",
    "groupTitle": "Aether Resource & Infrastructure Management",
    "title": "API & Connection Management",
    "description": "External endpoints, connection types and authentication requirements.",
    "examples": [
      "Provider REST API",
      " webhook",
      " internal service"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "CONNECTIONS-001",
        "name": "Provider REST API",
        "category": "Aether Resource & Infrastructure",
        "description": "Provider REST API — External endpoints, connection types and authentication requirements.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "CONNECTIONS-002",
        "name": " webhook",
        "category": "Aether Resource & Infrastructure",
        "description": " webhook — External endpoints, connection types and authentication requirements.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "CONNECTIONS-003",
        "name": " internal service",
        "category": "Aether Resource & Infrastructure",
        "description": " internal service — External endpoints, connection types and authentication requirements.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "security",
    "groupId": "resources",
    "groupTitle": "Aether Resource & Infrastructure Management",
    "title": "Security Management",
    "description": "Access boundaries, credential handling, data protection and safe-use rules.",
    "examples": [
      "Secret reference",
      " role permission",
      " retention rule"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "SECURITY-001",
        "name": "Secret reference",
        "category": "Aether Resource & Infrastructure",
        "description": "Secret reference — Access boundaries, credential handling, data protection and safe-use rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "SECURITY-002",
        "name": " role permission",
        "category": "Aether Resource & Infrastructure",
        "description": " role permission — Access boundaries, credential handling, data protection and safe-use rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "SECURITY-003",
        "name": " retention rule",
        "category": "Aether Resource & Infrastructure",
        "description": " retention rule — Access boundaries, credential handling, data protection and safe-use rules.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "knowledge",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Knowledge Management",
    "description": "Knowledge collections, source references, provenance and review state.",
    "examples": [
      "Project architecture",
      " technical reference",
      " approved guide"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "KNOWLEDGE-001",
        "name": "Project architecture",
        "category": "AI Evolution & Knowledge",
        "description": "Project architecture — Knowledge collections, source references, provenance and review state.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "KNOWLEDGE-002",
        "name": " technical reference",
        "category": "AI Evolution & Knowledge",
        "description": " technical reference — Knowledge collections, source references, provenance and review state.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "KNOWLEDGE-003",
        "name": " approved guide",
        "category": "AI Evolution & Knowledge",
        "description": " approved guide — Knowledge collections, source references, provenance and review state.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "learning",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Learning Management",
    "description": "Learning inputs, review steps, feedback examples and outcomes.",
    "examples": [
      "Reviewed answer",
      " evaluation feedback",
      " correction"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "LEARNING-001",
        "name": "Reviewed answer",
        "category": "AI Evolution & Knowledge",
        "description": "Reviewed answer — Learning inputs, review steps, feedback examples and outcomes.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "LEARNING-002",
        "name": " evaluation feedback",
        "category": "AI Evolution & Knowledge",
        "description": " evaluation feedback — Learning inputs, review steps, feedback examples and outcomes.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "LEARNING-003",
        "name": " correction",
        "category": "AI Evolution & Knowledge",
        "description": " correction — Learning inputs, review steps, feedback examples and outcomes.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "abilities",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Ability Management",
    "description": "Aether abilities, prerequisites, workflows and resource requirements.",
    "examples": [
      "Document understanding",
      " planning",
      " code assistance"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "ABILITIES-001",
        "name": "Document understanding",
        "category": "AI Evolution & Knowledge",
        "description": "Document understanding — Aether abilities, prerequisites, workflows and resource requirements.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "ABILITIES-002",
        "name": " planning",
        "category": "AI Evolution & Knowledge",
        "description": " planning — Aether abilities, prerequisites, workflows and resource requirements.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "ABILITIES-003",
        "name": " code assistance",
        "category": "AI Evolution & Knowledge",
        "description": " code assistance — Aether abilities, prerequisites, workflows and resource requirements.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "evolution",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Evolution Management",
    "description": "Proposed ability changes and manual approval lifecycle.",
    "examples": [
      "Proposal",
      " impact review",
      " approved change"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "EVOLUTION-001",
        "name": "Proposal",
        "category": "AI Evolution & Knowledge",
        "description": "Proposal — Proposed ability changes and manual approval lifecycle.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EVOLUTION-002",
        "name": " impact review",
        "category": "AI Evolution & Knowledge",
        "description": " impact review — Proposed ability changes and manual approval lifecycle.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "EVOLUTION-003",
        "name": " approved change",
        "category": "AI Evolution & Knowledge",
        "description": " approved change — Proposed ability changes and manual approval lifecycle.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "improvement",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Improvement Management",
    "description": "Improvement opportunities, baseline and measurable quality goals.",
    "examples": [
      "Reduce extraction errors",
      " improve clarity"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "IMPROVEMENT-001",
        "name": "Reduce extraction errors",
        "category": "AI Evolution & Knowledge",
        "description": "Reduce extraction errors — Improvement opportunities, baseline and measurable quality goals.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "IMPROVEMENT-002",
        "name": " improve clarity",
        "category": "AI Evolution & Knowledge",
        "description": " improve clarity — Improvement opportunities, baseline and measurable quality goals.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "versions",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Version Management",
    "description": "Versions of prompts, ability definitions and compatibility mappings.",
    "examples": [
      "Ability v1.0",
      " prompt v2.0",
      " mapping v1.1"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "VERSIONS-001",
        "name": "Ability v1.0",
        "category": "AI Evolution & Knowledge",
        "description": "Ability v1.0 — Versions of prompts, ability definitions and compatibility mappings.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "VERSIONS-002",
        "name": " prompt v2.0",
        "category": "AI Evolution & Knowledge",
        "description": " prompt v2.0 — Versions of prompts, ability definitions and compatibility mappings.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "VERSIONS-003",
        "name": " mapping v1.1",
        "category": "AI Evolution & Knowledge",
        "description": " mapping v1.1 — Versions of prompts, ability definitions and compatibility mappings.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  },
  {
    "id": "audit",
    "groupId": "evolution",
    "groupTitle": "AI Evolution & Knowledge Management",
    "title": "AI Audit & Activity Management",
    "description": "AI actions, decisions, actor, timestamps and traceability examples.",
    "examples": [
      "Action",
      " actor",
      " timestamp",
      " outcome"
    ],
    "fields": [
      "ID",
      "Name",
      "Description",
      "Category / Type",
      "Required inputs",
      "Expected outputs",
      "Related provider / model",
      "Utilities / tools",
      "Setup / source files",
      "Compatibility / limitations",
      "Reference status"
    ],
    "records": [
      {
        "id": "AUDIT-001",
        "name": "Action",
        "category": "AI Evolution & Knowledge",
        "description": "Action — AI actions, decisions, actor, timestamps and traceability examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "AUDIT-002",
        "name": " actor",
        "category": "AI Evolution & Knowledge",
        "description": " actor — AI actions, decisions, actor, timestamps and traceability examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "AUDIT-003",
        "name": " timestamp",
        "category": "AI Evolution & Knowledge",
        "description": " timestamp — AI actions, decisions, actor, timestamps and traceability examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      },
      {
        "id": "AUDIT-004",
        "name": " outcome",
        "category": "AI Evolution & Knowledge",
        "description": " outcome — AI actions, decisions, actor, timestamps and traceability examples.",
        "inputs": [
          "Request / configuration details"
        ],
        "outputs": [
          "Documented result / reference"
        ],
        "related": "See linked provider, model and utility references",
        "files": "Implementation / setup / test references to be confirmed",
        "status": "Illustrative hard-coded reference"
      }
    ]
  }
];

export function getAetherManagement(id) {
  return AETHER_MANAGEMENTS.find((item) => item.id === id) || null;
}

// Directed relationship catalogue for the static Aether management map.
// Each edge is shown from both management pages, so navigation works in both directions.
export const AETHER_MANAGEMENT_RELATIONSHIPS = [
  ["provider", "model", "Provider supplies models"],
  ["provider", "setup", "Provider integration and setup"],
  ["provider", "connections", "Provider API connection"],
  ["provider", "security", "Credential and access security"],
  ["model", "capability", "Model capability definition"],
  ["model", "compatibility", "Model compatibility"],
  ["model", "utilities", "Utilities supported by the model"],
  ["model", "prompts", "Model prompt configuration"],
  ["capability", "functionality", "Capabilities enable functionality"],
  ["capability", "compatibility", "Capability compatibility"],
  ["capability", "multimodal", "Multimodal capability support"],
  ["utilities", "functionality", "Utilities implement functionality"],
  ["utilities", "tools", "Utilities may use tools"],
  ["utilities", "processing", "Utility processing pipeline"],
  ["tools", "functionality", "Tools support functionality"],
  ["tools", "assignment", "Tools assigned to tasks"],
  ["prompts", "tasks", "Prompts guide task execution"],
  ["prompts", "processing", "Prompt processing"],
  ["processing", "io", "Processing consumes and produces I/O"],
  ["processing", "validation", "Processing output validation"],
  ["tasks", "workflow", "Tasks are organised into workflows"],
  ["tasks", "assignment", "Tasks receive resource assignments"],
  ["tasks", "prompts", "Tasks use prompt templates"],
  ["tasks", "evaluation", "Task results are evaluated"],
  ["workflow", "assignment", "Workflow resource allocation"],
  ["workflow", "execution", "Workflow runs through execution"],
  ["workflow", "recovery", "Workflow error recovery"],
  ["assignment", "registry", "Assignments use registered resources"],
  ["assignment", "collection", "Missing resources trigger collection"],
  ["assignment", "execution", "Assigned resources are used in execution"],
  ["execution", "history", "Execution creates history records"],
  ["execution", "evaluation", "Execution results are evaluated"],
  ["execution", "recovery", "Execution failures and recovery"],
  ["history", "audit", "History supports audit activity"],
  ["evaluation", "improvement", "Evaluation informs improvement"],
  ["recovery", "audit", "Recovery events are auditable"],
  ["io", "input-formats", "I/O management defines accepted input formats"],
  ["io", "output-formats", "I/O management defines produced output formats"],
  ["input-formats", "files", "Input formats are processed as files"],
  ["input-formats", "multimodal", "Input formats include multimodal content"],
  ["input-formats", "validation", "Input validation"],
  ["output-formats", "conversion", "Output format conversion"],
  ["output-formats", "validation", "Output validation"],
  ["files", "data", "Files are parsed into data"],
  ["files", "conversion", "File conversion"],
  ["files", "storage", "Files use managed storage"],
  ["data", "conversion", "Data transformation"],
  ["data", "validation", "Data validation"],
  ["multimodal", "capability", "Multimodal model capabilities"],
  ["multimodal", "files", "Multimodal file intake"],
  ["conversion", "validation", "Validate converted content"],
  ["collection", "registry", "Collected resources enter the registry"],
  ["collection", "setup", "Collected resources require setup"],
  ["registry", "setup", "Registered resources have setup metadata"],
  ["registry", "storage", "Resource artefacts and metadata storage"],
  ["setup", "connections", "Setup configures API connections"],
  ["setup", "security", "Setup applies security requirements"],
  ["connections", "security", "Secure API connections"],
  ["knowledge", "learning", "Knowledge is a learning source"],
  ["knowledge", "abilities", "Knowledge supports abilities"],
  ["learning", "abilities", "Learning develops abilities"],
  ["learning", "improvement", "Learning outcomes inform improvement"],
  ["abilities", "functionality", "Abilities expose functionality"],
  ["abilities", "evolution", "Abilities are evolved"],
  ["evolution", "improvement", "Evolution drives improvement"],
  ["improvement", "versions", "Improvements are released as versions"],
  ["versions", "audit", "Version changes are audited"],
  ["evolution", "audit", "Evolution activity is audited"],
  ["knowledge", "audit", "Knowledge changes are auditable"],
];


// Record-level flow edges for the illustrative document-summary scenario.
// These links are explicit data references; they do not claim live provider execution.
export const AETHER_RECORD_FLOWS = [
  {
    id: "document-summary-main",
    title: "Document summary — reference flow",
    description: "Illustrative path from provider selection through output evaluation. Records remain hard-coded examples, not verified runtime state.",
    edges: [
      { from: ["provider", "PROVIDER-001"], to: ["model", "MODEL-001"], label: "provides model" },
      { from: ["provider", "PROVIDER-001"], to: ["model", "MODEL-002"], label: "provides model" },
      { from: ["provider", "PROVIDER-001"], to: ["model", "MODEL-003"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-004"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-005"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-006"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-007"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-008"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-009"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-010"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-011"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-012"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-013"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-014"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-015"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-016"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-017"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-018"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-019"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-020"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-021"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-022"], label: "provides model" },
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-023"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-024"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-025"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-026"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-027"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-028"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-029"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-030"], label: "provides model" },
      { from: ["provider", "PROVIDER-004"], to: ["model", "MODEL-031"], label: "provides model" },
      { from: ["provider", "PROVIDER-004"], to: ["model", "MODEL-032"], label: "provides model" },
      { from: ["provider", "PROVIDER-005"], to: ["model", "MODEL-033"], label: "provides model" },
      { from: ["provider", "PROVIDER-005"], to: ["model", "MODEL-034"], label: "provides model" },
      { from: ["provider", "PROVIDER-006"], to: ["model", "MODEL-035"], label: "provides model" },
      { from: ["provider", "PROVIDER-006"], to: ["model", "MODEL-036"], label: "provides model" },
      { from: ["provider", "PROVIDER-006"], to: ["model", "MODEL-037"], label: "provides model" },
      { from: ["model", "MODEL-001"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-001"], to: ["capability", "CAPABILITY-002"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-002"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-002"], to: ["capability", "CAPABILITY-002"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-003"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-003"], to: ["capability", "CAPABILITY-002"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-003"], to: ["capability", "CAPABILITY-010"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-004"], to: ["capability", "CAPABILITY-008"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-005"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-006"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-007"], to: ["capability", "CAPABILITY-004"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-008"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-009"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-010"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-011"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-012"], to: ["capability", "CAPABILITY-004"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-013"], to: ["capability", "CAPABILITY-003"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-014"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-015"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-016"], to: ["capability", "CAPABILITY-006"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-016"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-017"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-018"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-018"], to: ["capability", "CAPABILITY-010"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-019"], to: ["capability", "CAPABILITY-005"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-019"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-020"], to: ["capability", "CAPABILITY-006"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-020"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-021"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-022"], to: ["capability", "CAPABILITY-007"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-023"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-024"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-025"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-026"], to: ["capability", "CAPABILITY-009"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-027"], to: ["capability", "CAPABILITY-005"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-028"], to: ["capability", "CAPABILITY-005"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-029"], to: ["capability", "CAPABILITY-009"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-030"], to: ["capability", "CAPABILITY-009"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-031"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-032"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-033"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-033"], to: ["capability", "CAPABILITY-010"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-034"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-034"], to: ["capability", "CAPABILITY-010"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-035"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-035"], to: ["capability", "CAPABILITY-002"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-036"], to: ["capability", "CAPABILITY-001"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-036"], to: ["capability", "CAPABILITY-002"], label: "catalogue mapping · verify model setup" },
      { from: ["model", "MODEL-037"], to: ["capability", "CAPABILITY-003"], label: "catalogue mapping · verify model setup" },
      { from: ["workflow", "WORKFLOW-001"], to: ["assignment", "ASSIGNMENT-001"], label: "resource selection" },
      { from: ["assignment", "ASSIGNMENT-001"], to: ["execution", "EXECUTION-001"], label: "queues execution" },
      { from: ["execution", "EXECUTION-002"], to: ["io", "IO-001"], label: "produces text output" },
      { from: ["io", "IO-001"], to: ["output-formats", "OUTPUT-FORMATS-001"], label: "formats output" },
      { from: ["capability", "CAPABILITY-001"], to: ["utilities", "UTIL-CLAUDE-summarize"], label: "enables summarization utility" },
      { from: ["utilities", "UTIL-CLAUDE-summarize"], to: ["tasks", "AITASK-003"], label: "executes registered summarization task" },
      { from: ["output-formats", "OUTPUT-FORMATS-001"], to: ["evaluation", "EVALUATION-001"], label: "evaluated for accuracy" }
    ],
    branches: [
      {
        id: "missing-resource",
        condition: "When the required model or utility is unavailable",
        edges: [
          { from: ["assignment", "ASSIGNMENT-001"], to: ["collection", "COLLECTION-002"], label: "create Admin resource request" },
          { from: ["collection", "COLLECTION-002"], to: ["setup", "SETUP-001"], label: "configure required setup" },
          { from: ["setup", "SETUP-001"], to: ["registry", "REGISTRY-001"], label: "register collected resource" },
          { from: ["registry", "REGISTRY-001"], to: ["execution", "EXECUTION-001"], label: "retry queued execution" }
        ]
      }
    ]
  }
];
