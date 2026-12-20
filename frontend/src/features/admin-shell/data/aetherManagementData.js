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
      " Google Gemini",
      " Groq",
      " NVIDIA NIM"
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
        "description": "Anthropic — Provider identity, API family, integration mode and connection requirements.",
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
        "id": "PROVIDER-002",
        "name": " Google Gemini",
        "category": "AI & Intelligence",
        "description": " Google Gemini — Provider identity, API family, integration mode and connection requirements.",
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
        "id": "PROVIDER-003",
        "name": " Groq",
        "category": "AI & Intelligence",
        "description": " Groq — Provider identity, API family, integration mode and connection requirements.",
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
        "id": "PROVIDER-004",
        "name": " NVIDIA NIM",
        "category": "AI & Intelligence",
        "description": " NVIDIA NIM — Provider identity, API family, integration mode and connection requirements.",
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
    "id": "model",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Model Management",
    "description": "Model identifiers, provider mapping, context limits and supported modalities.",
    "examples": [
      "Claude Haiku 5.5",
      " Gemini 3.6 Flash",
      " GPT OSS 120B"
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
        "id": "MODEL-001",
        "name": "Claude Haiku 5.5",
        "category": "AI & Intelligence",
        "description": "Claude Haiku 5.5 — Model identifiers, provider mapping, context limits and supported modalities.",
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
        "id": "MODEL-002",
        "name": " Gemini 3.6 Flash",
        "category": "AI & Intelligence",
        "description": " Gemini 3.6 Flash — Model identifiers, provider mapping, context limits and supported modalities.",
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
        "id": "MODEL-003",
        "name": " GPT OSS 120B",
        "category": "AI & Intelligence",
        "description": " GPT OSS 120B — Model identifiers, provider mapping, context limits and supported modalities.",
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
    "id": "capability",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Capability Management",
    "description": "Verified and documented capabilities with limitations and evidence.",
    "examples": [
      "Text generation",
      " image understanding",
      " embeddings"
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
        "name": " embeddings",
        "category": "AI & Intelligence",
        "description": " embeddings — Verified and documented capabilities with limitations and evidence.",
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
    "id": "utilities",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Utilities Management",
    "description": "Reusable utility contracts, inputs, outputs, implementation and test files.",
    "examples": [
      "summarizeText",
      " extractStructuredData",
      " transcribeAudio"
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
        "id": "UTILITIES-001",
        "name": "summarizeText",
        "category": "AI & Intelligence",
        "description": "summarizeText — Reusable utility contracts, inputs, outputs, implementation and test files.",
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
        "id": "UTILITIES-002",
        "name": " extractStructuredData",
        "category": "AI & Intelligence",
        "description": " extractStructuredData — Reusable utility contracts, inputs, outputs, implementation and test files.",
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
        "id": "UTILITIES-003",
        "name": " transcribeAudio",
        "category": "AI & Intelligence",
        "description": " transcribeAudio — Reusable utility contracts, inputs, outputs, implementation and test files.",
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
    "id": "functionality",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Functionality Management",
    "description": "User-facing abilities grouped by purpose and expected outcome.",
    "examples": [
      "Writing",
      " analysis",
      " extraction",
      " planning"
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
        "id": "FUNCTIONALITY-001",
        "name": "Writing",
        "category": "AI & Intelligence",
        "description": "Writing — User-facing abilities grouped by purpose and expected outcome.",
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
        "id": "FUNCTIONALITY-002",
        "name": " analysis",
        "category": "AI & Intelligence",
        "description": " analysis — User-facing abilities grouped by purpose and expected outcome.",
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
        "id": "FUNCTIONALITY-003",
        "name": " extraction",
        "category": "AI & Intelligence",
        "description": " extraction — User-facing abilities grouped by purpose and expected outcome.",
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
        "id": "FUNCTIONALITY-004",
        "name": " planning",
        "category": "AI & Intelligence",
        "description": " planning — User-facing abilities grouped by purpose and expected outcome.",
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
    "id": "tools",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Tools Management",
    "description": "Callable tools, schemas, permissions and execution boundaries.",
    "examples": [
      "Calculator",
      " file reader",
      " web search"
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
        "name": "Calculator",
        "category": "AI & Intelligence",
        "description": "Calculator — Callable tools, schemas, permissions and execution boundaries.",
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
        "id": "TOOLS-002",
        "name": " file reader",
        "category": "AI & Intelligence",
        "description": " file reader — Callable tools, schemas, permissions and execution boundaries.",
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
        "id": "TOOLS-003",
        "name": " web search",
        "category": "AI & Intelligence",
        "description": " web search — Callable tools, schemas, permissions and execution boundaries.",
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
    "id": "prompts",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Prompt Management",
    "description": "System instructions, task prompts, templates and version references.",
    "examples": [
      "System prompt",
      " summarization prompt",
      " code review prompt"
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
        "id": "PROMPTS-001",
        "name": "System prompt",
        "category": "AI & Intelligence",
        "description": "System prompt — System instructions, task prompts, templates and version references.",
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
        "id": "PROMPTS-002",
        "name": " summarization prompt",
        "category": "AI & Intelligence",
        "description": " summarization prompt — System instructions, task prompts, templates and version references.",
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
        "id": "PROMPTS-003",
        "name": " code review prompt",
        "category": "AI & Intelligence",
        "description": " code review prompt — System instructions, task prompts, templates and version references.",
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
    "id": "processing",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Processing Management",
    "description": "Input preparation, model adaptation, output normalization and delivery.",
    "examples": [
      "Normalize input",
      " construct request",
      " normalize output"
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
        "id": "PROCESSING-001",
        "name": "Normalize input",
        "category": "AI & Intelligence",
        "description": "Normalize input — Input preparation, model adaptation, output normalization and delivery.",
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
        "id": "PROCESSING-002",
        "name": " construct request",
        "category": "AI & Intelligence",
        "description": " construct request — Input preparation, model adaptation, output normalization and delivery.",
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
        "id": "PROCESSING-003",
        "name": " normalize output",
        "category": "AI & Intelligence",
        "description": " normalize output — Input preparation, model adaptation, output normalization and delivery.",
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
    "id": "compatibility",
    "groupId": "intelligence",
    "groupTitle": "AI & Intelligence Management",
    "title": "AI Compatibility Management",
    "description": "Provider/model/utility/format compatibility and known restrictions.",
    "examples": [
      "Claude + PDF input",
      " Gemini + embeddings"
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
        "id": "COMPATIBILITY-001",
        "name": "Claude + PDF input",
        "category": "AI & Intelligence",
        "description": "Claude + PDF input — Provider/model/utility/format compatibility and known restrictions.",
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
        "id": "COMPATIBILITY-002",
        "name": " Gemini + embeddings",
        "category": "AI & Intelligence",
        "description": " Gemini + embeddings — Provider/model/utility/format compatibility and known restrictions.",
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
    "id": "tasks",
    "groupId": "execution",
    "groupTitle": "AI Execution Management",
    "title": "AI Task Management",
    "description": "Task definitions, required inputs, expected outputs and completion criteria.",
    "examples": [
      "Document summary",
      " code generation",
      " data analysis"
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
        "id": "TASKS-001",
        "name": "Document summary",
        "category": "AI Execution",
        "description": "Document summary — Task definitions, required inputs, expected outputs and completion criteria.",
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
        "id": "TASKS-002",
        "name": " code generation",
        "category": "AI Execution",
        "description": " code generation — Task definitions, required inputs, expected outputs and completion criteria.",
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
        "id": "TASKS-003",
        "name": " data analysis",
        "category": "AI Execution",
        "description": " data analysis — Task definitions, required inputs, expected outputs and completion criteria.",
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
    "description": "Accepted input formats, MIME types, size limits and validation.",
    "examples": [
      "text/plain",
      " image/png",
      " application/pdf"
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
        "id": "INPUT-FORMATS-001",
        "name": "text/plain",
        "category": "AI Input & Output Processing",
        "description": "text/plain — Accepted input formats, MIME types, size limits and validation.",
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
        "id": "INPUT-FORMATS-002",
        "name": " image/png",
        "category": "AI Input & Output Processing",
        "description": " image/png — Accepted input formats, MIME types, size limits and validation.",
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
        "id": "INPUT-FORMATS-003",
        "name": " application/pdf",
        "category": "AI Input & Output Processing",
        "description": " application/pdf — Accepted input formats, MIME types, size limits and validation.",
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
    "id": "output-formats",
    "groupId": "io",
    "groupTitle": "AI Input & Output Processing Management",
    "title": "Output Format Management",
    "description": "Output types, serialization, rendering and delivery requirements.",
    "examples": [
      "Text",
      " JSON",
      " CSV",
      " Markdown"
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
        "id": "OUTPUT-FORMATS-001",
        "name": "Text",
        "category": "AI Input & Output Processing",
        "description": "Text — Output types, serialization, rendering and delivery requirements.",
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
        "id": "OUTPUT-FORMATS-002",
        "name": " JSON",
        "category": "AI Input & Output Processing",
        "description": " JSON — Output types, serialization, rendering and delivery requirements.",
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
        "id": "OUTPUT-FORMATS-003",
        "name": " CSV",
        "category": "AI Input & Output Processing",
        "description": " CSV — Output types, serialization, rendering and delivery requirements.",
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
        "id": "OUTPUT-FORMATS-004",
        "name": " Markdown",
        "category": "AI Input & Output Processing",
        "description": " Markdown — Output types, serialization, rendering and delivery requirements.",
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
      { from: ["provider", "PROVIDER-002"], to: ["model", "MODEL-002"], label: "provides model" },
      { from: ["provider", "PROVIDER-003"], to: ["model", "MODEL-003"], label: "provides model" },
      { from: ["model", "MODEL-001"], to: ["capability", "CAPABILITY-001"], label: "supports capability" },
      { from: ["capability", "CAPABILITY-001"], to: ["utilities", "UTILITIES-001"], label: "enables utility" },
      { from: ["utilities", "UTILITIES-001"], to: ["tasks", "TASKS-001"], label: "used for task" },
      { from: ["tasks", "TASKS-001"], to: ["workflow", "WORKFLOW-001"], label: "enters workflow" },
      { from: ["workflow", "WORKFLOW-001"], to: ["assignment", "ASSIGNMENT-001"], label: "resource selection" },
      { from: ["assignment", "ASSIGNMENT-001"], to: ["execution", "EXECUTION-001"], label: "queues execution" },
      { from: ["execution", "EXECUTION-002"], to: ["io", "IO-001"], label: "produces text output" },
      { from: ["io", "IO-001"], to: ["output-formats", "OUTPUT-FORMATS-001"], label: "formats output" },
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
