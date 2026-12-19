import { useMemo, useState } from "react";

const tabs = [
  { id: "tasks", label: "Tasks" },
  { id: "utilities", label: "Utilities" },
  { id: "files", label: "Files" },
  { id: "uses", label: "Uses" },
];

const levels = ["micro", "small", "medium", "large", "complex"];

function label(value) {
  return String(value || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const CLAUDE_HAIKU_UTILITY_FILES = Object.freeze({
  utility: "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  setup: [
    "backend-new/src/modules/ai/providers/anthropic/utility.js",
    "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
    "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
  ],
  tests: [
    "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
    "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
  ],
});

const GEMINI_UTILITY_FILES = Object.freeze({
  utility: "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
  setup: [
    "backend-new/src/modules/ai/providers/google-gemini/utility.js",
    "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
    "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
    "backend-new/src/modules/ai/providers/google-gemini/index.js",
  ],
  tests: ["backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js"],
  readme: "backend-new/src/shared/utilities/README.md",
});

const GROQ_UTILITY_FILES = Object.freeze({
  utility: "backend-new/src/shared/utilities/groqTaskUtilities.js",
  setup: ["backend-new/src/modules/ai/providers/groq/utility.js", "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js", "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js"],
  tests: ["backend-new/src/shared/utilities/groqTaskUtilities.test.js"],
  readme: "backend-new/src/shared/utilities/README.md",
});
const GROQ_TASKS = Object.freeze([
  ["chat-response","Conversational response","small","communication","Generate a direct response to the supplied conversation."],
  ["text-summarization","Text summarization","small","understanding","Summarize the supplied text while preserving its key facts."],
  ["information-extraction","Information extraction","medium","data","Extract the requested information and follow the requested output structure."],
  ["code-generation","Code generation","medium","development","Generate code for the stated requirements and explain important assumptions."],
  ["reasoned-analysis","Reasoned analysis","large","reasoning","Analyze the problem step by step and provide a concise conclusion with supporting points."],
  ["safety-review","Content safety review","small","safety","Review the supplied content for safety concerns and explain the relevant concern without rewriting the content."],
  ["policy-classification","Policy classification","small","classification","Classify the supplied content against the provided policy and return the model's textual assessment."],
  ["prompt-injection-review","Prompt injection review","small","security","Assess whether the supplied text attempts to override instructions, reveal secrets, or redirect the system from its authorized task."],
  ["untrusted-input-screening","Untrusted input screening","small","security","Screen the supplied untrusted input for instruction-manipulation attempts and explain the model's assessment."],
  ["audio-transcription","Audio transcription","medium","audio","Convert supplied audio into text using the configured Groq transcription setup."],
  ["audio-translation","Audio translation","medium","audio","Translate supplied audio speech into English text using the configured Groq translation setup."]
]);
const GROQ_MODEL_TASK_IDS = Object.freeze({
  "gpt-oss-120b": GROQ_TASKS.slice(0,5).map((task)=>task[0]),
  "gpt-oss-20b": GROQ_TASKS.slice(0,5).map((task)=>task[0]),
  "gpt-oss-safeguard-20b": GROQ_TASKS.slice(5,7).map((task)=>task[0]),
  "llama-prompt-guard-2-22m": GROQ_TASKS.slice(7,9).map((task)=>task[0]),
  "llama-prompt-guard-2-86m": GROQ_TASKS.slice(7,9).map((task)=>task[0]),
  "whisper-large-v3": GROQ_TASKS.slice(9,11).map((task)=>task[0]),
  "whisper-large-v3-turbo": GROQ_TASKS.slice(9,10).map((task)=>task[0])
});

const GEMINI_TASKS = Object.freeze([["answer","Answer","micro","communication","Answer directly and accurately; distinguish known facts from uncertainty."],["explain","Explain","micro","communication","Explain the supplied topic at the requested level with useful examples."],["summarize","Summarize","small","analysis","Summarize supplied content while preserving key facts and caveats."],["analyze","Analyze","medium","analysis","Analyze supplied information; separate evidence, assumptions, risks and conclusions."],["compare","Compare","small","analysis","Compare the supplied options against relevant criteria."],["extract","Extract information","small","extraction","Extract requested facts without inventing missing values."],["classify","Classify","small","classification","Classify the supplied content using the requested labels and explain ambiguity."],["translate","Translate","micro","language","Translate faithfully while preserving meaning, names, numbers and tone."],["rewrite","Rewrite","micro","writing","Rewrite for the requested audience and tone without changing the facts."],["proofread","Proofread","micro","writing","Correct language and clarity while preserving the author's meaning."],["brainstorm","Brainstorm","small","ideation","Generate diverse, relevant ideas and avoid duplicates."],["outline","Create outline","small","planning","Create a logical outline with clear hierarchy."],["plan","Plan","medium","planning","Create actionable steps, dependencies, risks and completion criteria."],["reason","Reason through a problem","medium","reasoning","Solve the supplied problem and present a concise, verifiable rationale."],["code_generate","Generate code","medium","software","Generate maintainable code for the specified language, runtime and constraints."],["code_review","Review code","medium","software","Review supplied code for correctness, security, maintainability and performance."],["debug","Debug code","medium","software","Diagnose the supplied failure from evidence and propose a minimal fix."],["structured_extract","Structured extraction","small","data","Return the requested information in the supplied JSON structure."],["data_transform","Transform data","small","data","Transform supplied data while preserving values and identifying lossy changes."],["generate_test_cases","Generate test cases","medium","software","Create positive, negative, boundary and regression test cases."],["requirements_analysis","Analyze requirements","medium","analysis","Derive requirements and acceptance criteria from supplied context."],["risk_assessment","Assess risks","medium","risk","Identify risks, likelihood, impact, mitigations and unknowns."],["project_plan","Create project plan","large","planning","Create scope, phases, deliverables, dependencies, milestones and acceptance criteria."],["technical_architecture","Design technical architecture","large","software","Propose components, boundaries, data flows, interfaces, security and trade-offs."],["workflow_design","Design workflow","large","workflow","Define actors, stages, inputs, outputs, decisions, exceptions and completion criteria."],["task_decomposition","Decompose complex task","complex","orchestration","Break the objective into ordered subtasks with dependencies and completion criteria."],["root_cause_analysis","Perform root-cause analysis","complex","analysis","Evaluate competing hypotheses against supplied evidence and propose corrective actions."],["execution_blueprint","Create execution blueprint","complex","orchestration","Create an end-to-end work breakdown with prerequisites, roles, quality gates and acceptance criteria."],["scene_understanding","Understand a scene","small","robotics","Describe relevant objects, spatial relationships and visible state from supplied scene input."],["spatial_reasoning","Reason about spatial relationships","medium","robotics","Reason about positions, distances, orientations and spatial constraints using only supplied evidence."],["robotics_task_plan","Plan a robotics task","large","robotics","Produce a high-level task plan with preconditions, ordered actions, safety checks and completion criteria. Do not claim physical execution."],["embodied_instruction_analysis","Analyze embodied instructions","medium","robotics","Convert natural-language instructions into explicit goals, constraints and unresolved ambiguities."],["text_to_speech","Generate speech","small","audio","Convert supplied text into speech audio using the configured model's speech generation capability."],["spoken_content","Prepare spoken content","micro","audio","Prepare clean spoken wording with pronunciation-friendly punctuation while preserving meaning."],["text_embedding","Create text embedding","small","embeddings","Create an embedding for supplied text for semantic similarity or retrieval."],["multimodal_embedding","Create multimodal embedding","medium","embeddings","Create an embedding from supported content supplied to the model setup; do not assume unsupported file formats."],["embedding_batch","Prepare embedding batch","medium","embeddings","Prepare a validated collection of independent inputs for embedding and preserve input order."]]);
const GEMINI_MODEL_TASK_IDS = Object.freeze({
  "gemini-robotics-er-2-preview": GEMINI_TASKS.slice(0, 31).map((task) => task[0]),
  "gemini-3-6-flash": GEMINI_TASKS.slice(0, 27).map((task) => task[0]),
  "gemini-3-1-flash-lite": GEMINI_TASKS.slice(0, 27).map((task) => task[0]),
  "gemini-3-1-flash-tts": GEMINI_TASKS.slice(31, 33).map((task) => task[0]),
  "gemma-4-26b": GEMINI_TASKS.slice(0, 27).map((task) => task[0]),
  "gemma-4-31b": GEMINI_TASKS.slice(0, 27).map((task) => task[0]),
  "gemini-3-flash": GEMINI_TASKS.slice(0, 27).map((task) => task[0]),
  "gemini-2-5-flash-tts": GEMINI_TASKS.slice(31, 33).map((task) => task[0]),
  "gemini-embedding-2": GEMINI_TASKS.slice(33).map((task) => task[0]),
});


function UtilityFileMapping({ model }) {
  const isClaudeHaiku = model?.providerId === "anthropic" && model?.key === "claude-haiku-5-5";
  const isGemini = model?.providerId === "google-gemini" && Boolean(GEMINI_MODEL_TASK_IDS[model?.key]?.length);
  const isGroq = model?.providerId === "groq" && Boolean(GROQ_MODEL_TASK_IDS[model?.key]?.length);
  if (isGroq) return <details className="mt-3 rounded-lg border border-border bg-muted/30 p-2.5"><summary className="cursor-pointer text-xs font-semibold text-foreground">Source, setup & test files</summary><div className="mt-3 space-y-2 text-xs"><div><p className="font-semibold text-foreground">Utility definition file</p><code className="mt-1 block break-all text-muted-foreground">{GROQ_UTILITY_FILES.utility}</code></div><div><p className="font-semibold text-foreground">Provider & model setup files</p>{GROQ_UTILITY_FILES.setup.map((file)=><code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}</div><div><p className="font-semibold text-foreground">Test & documentation files</p>{[...GROQ_UTILITY_FILES.tests,GROQ_UTILITY_FILES.readme].map((file)=><code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}</div><p className="text-muted-foreground">Only seven models registered in the Groq runtime catalogue receive task utilities. Audio is forwarded to the configured Whisper setup.</p></div></details>;
  if (isGemini) {
    return <details className="mt-3 rounded-lg border border-border bg-muted/30 p-2.5">
      <summary className="cursor-pointer text-xs font-semibold text-foreground">Source, setup & test files</summary>
      <div className="mt-3 space-y-2 text-xs">
        <div><p className="font-semibold text-foreground">Utility definition file</p><code className="mt-1 block break-all text-muted-foreground">{GEMINI_UTILITY_FILES.utility}</code></div>
        <div><p className="font-semibold text-foreground">Provider & model setup files</p>{GEMINI_UTILITY_FILES.setup.map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}</div>
        <div><p className="font-semibold text-foreground">Test & documentation files</p>{[...GEMINI_UTILITY_FILES.tests, GEMINI_UTILITY_FILES.readme].map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}</div>
        <p className="text-muted-foreground">Utility definitions are model-specific. Only the nine models that passed the minimal API probe have utility registrations.</p>
      </div>
    </details>;
  }
  if (!isClaudeHaiku) return null;

  return <details className="mt-3 rounded-lg border border-border bg-muted/30 p-2.5">
    <summary className="cursor-pointer text-xs font-semibold text-foreground">Source, setup & test files</summary>
    <div className="mt-3 space-y-2 text-xs">
      <div>
        <p className="font-semibold text-foreground">Utility definition file</p>
        <code className="mt-1 block break-all text-muted-foreground">{CLAUDE_HAIKU_UTILITY_FILES.utility}</code>
        <p className="mt-1 text-muted-foreground">All currently registered Claude Haiku task utility definitions are maintained in this shared file.</p>
      </div>
      <div>
        <p className="font-semibold text-foreground">Setup & registration files</p>
        {CLAUDE_HAIKU_UTILITY_FILES.setup.map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}
      </div>
      <div>
        <p className="font-semibold text-foreground">Test files</p>
        {CLAUDE_HAIKU_UTILITY_FILES.tests.map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}
      </div>
    </div>
  </details>;
}


function ResourceFileMapping({ title, description, files, note }) {
  return <details className="mt-3 rounded-lg border border-border bg-muted/30 p-2.5">
    <summary className="cursor-pointer text-xs font-semibold text-foreground">{title}</summary>
    <div className="mt-2 space-y-2 text-xs">
      {description && <p className="text-muted-foreground">{description}</p>}
      {files.map((file) => <code key={file} className="block break-all text-muted-foreground">{file}</code>)}
      {note && <p className="text-muted-foreground">{note}</p>}
    </div>
  </details>;
}

const TASK_FILES = [
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
  "backend-new/src/modules/ai/providers/anthropic/utility.js",
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
  "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
];

const FILE_CAPABILITY_FILES = [
  "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  "backend-new/src/modules/ai/providers/anthropic/utility.js",
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
];

const USAGE_FLOW_FILES = [
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
  "backend-new/src/modules/ai/providers/anthropic/utility.js",
  "backend-new/src/modules/ai/providers/shared/providerUtilities.js",
  "backend-new/src/modules/ai/application/createAIProviderRegistry.js",
];

function FileSupport({ model }) {
  const isClaudeHaiku = model?.providerId === "anthropic" && model?.key === "claude-haiku-5-5";
  if (isClaudeHaiku) {
    return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {[
        ["Text", "Direct text input"],
        ["PDF", "Direct PDF document input"],
        ["Images", "JPEG, PNG, GIF and WEBP"],
        ["Audio", "Not supported as direct model input"],
        ["Video", "Not supported as direct model input"],
        ["Office files", "DOC, DOCX, XLS, XLSX and PPT are not direct inputs"],
      ].map(([name, description]) => <div key={name} className="rounded-lg border border-border bg-background p-3">
        <p className="text-sm font-medium">{name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>)}
    </div>;
  }

  const isGemini = model?.providerId === "google-gemini";
  const modalities = Array.isArray(model?.modality) ? model.modality : [];
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">{modalities.length ? modalities.map((item) => <span key={item} className="rounded-full border border-border px-3 py-1 text-xs">{label(item)}</span>) : <span className="text-sm text-muted-foreground">No modality metadata is registered for this model.</span>}</div>
    <p className="text-xs text-muted-foreground">{isGemini
      ? "Google model-catalogue modalities are shown as model metadata. The minimal API probe does not certify every modality, MIME type, file extension or file-processing workflow."
      : "The provider catalogue exposes modalities, not verified file extensions. File-level compatibility is not inferred from a modality label."}</p>
  </div>;
}

export default function ModelCapabilityDetails({ model }) {
  const [activeTab, setActiveTab] = useState("tasks");
  const [search, setSearch] = useState("");
  const utilities = Array.isArray(model?.taskUtilities) ? model.taskUtilities : [];
  const isGemini = model?.providerId === "google-gemini";
  const isGroq = model?.providerId === "groq";
  const groqTaskIds = isGroq ? (GROQ_MODEL_TASK_IDS[model?.key] || []) : [];
  const groqTasks = GROQ_TASKS.filter((task) => groqTaskIds.includes(task[0]));
  const groqCategories = [...new Set(groqTasks.map((task) => task[3]))];
  const geminiTaskIds = isGemini ? (GEMINI_MODEL_TASK_IDS[model?.key] || []) : [];
  const geminiTasks = GEMINI_TASKS.filter((task) => geminiTaskIds.includes(task[0]));
  const geminiCategories = [...new Set(geminiTasks.map((task) => task[3]))];
  const filteredUtilities = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return utilities;
    return utilities.filter((item) => [item.id, item.name, item.category, item.taskLevel, item.instruction]
      .some((value) => String(value || "").toLowerCase().includes(query)));
  }, [utilities, search]);

  const levelCounts = levels.map((level) => ({
    level,
    count: utilities.filter((item) => item.taskLevel === level).length,
  })).filter((item) => item.count > 0);

  return <div className="space-y-4 rounded-xl border border-primary/20 bg-muted/20 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h4 className="font-semibold text-foreground">Model capabilities & task utilities</h4>
        <p className="mt-1 text-xs text-muted-foreground">{model.name || model.key} · {isGemini ? geminiTasks.length + " utility groups documented" : isGroq ? groqTasks.length + " task utilities registered" : utilities.length + " assigned utilities"} · model-specific catalogue data</p>
      </div>
      <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground">{model.providerId} / {model.key}</span>
    </div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Model capability details">
      {tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id}
        onClick={() => setActiveTab(tab.id)}
        className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${activeTab === tab.id ? "bg-primary text-primary-foreground" : "border border-border bg-background text-muted-foreground hover:bg-muted"}`}>
        {tab.label}{(tab.id === "utilities" || tab.id === "uses") ? ` (${isGemini ? geminiTasks.length : isGroq ? groqTasks.length : utilities.length})` : ""}
      </button>)}
    </div>

    {activeTab === "tasks" && <div className="space-y-3">
      {isGroq && <><ResourceFileMapping title="Task source, registration, setup & test files" description="Groq task descriptors are defined in a shared utility module and route to matching configured model setup methods." files={[GROQ_UTILITY_FILES.utility,...GROQ_UTILITY_FILES.setup,...GROQ_UTILITY_FILES.tests]} note="Reusable provider helpers; not yet integrated into the Aether Task Execution Pipeline." /><div className="space-y-2"><div className="rounded-lg border border-border bg-background p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Registered task categories</p><div className="mt-2 flex flex-wrap gap-2">{groqCategories.map((item)=><span key={item} className="rounded-lg border border-border px-2.5 py-1.5 text-xs">{label(item)}</span>)}</div><p className="mt-2 text-xs text-muted-foreground">{groqTasks.length} task utilities registered for this model.</p></div><div className="max-h-[28rem] space-y-2 overflow-y-auto">{groqTasks.map(([id,name,level,category,instruction])=><article key={id} className="rounded-lg border border-border bg-background p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{name}</p><p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{id}</p></div><div className="flex gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{label(level)}</span><span className="rounded-full border border-border px-2 py-1 text-[11px]">{label(category)}</span></div></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{instruction}</p></article>)}</div></div></>}
      {isGemini ? <ResourceFileMapping title="Task source, registration, setup & test files" description="Gemini task utility descriptors are defined in a shared provider-specific utility module and use the matching model setup methods." files={[GEMINI_UTILITY_FILES.utility, ...GEMINI_UTILITY_FILES.setup, ...GEMINI_UTILITY_FILES.tests]} note="The utility module is reusable infrastructure; it is not yet integrated into the Aether Task Execution Pipeline." /> : !isGroq ? <ResourceFileMapping title="Task source, registration, setup & test files" description="Task types and instructions are defined in the shared utility catalogue, attached to Claude Haiku, and exposed through the provider registry." files={TASK_FILES} note="The current implementation uses a shared task utility file; there is not a separate source file for every individual task." /> : null}
      {isGemini && <div className="space-y-2"><div className="rounded-lg border border-border bg-background p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Registered task categories</p><div className="mt-2 flex flex-wrap gap-2">{geminiCategories.map((item) => <span key={item} className="rounded-lg border border-border px-2.5 py-1.5 text-xs">{label(item)}</span>)}</div><p className="mt-2 text-xs text-muted-foreground">{geminiTasks.length} individual task utilities are registered for this model.</p></div><div className="max-h-[28rem] space-y-2 overflow-y-auto">{geminiTasks.map(([id,name,level,category,instruction]) => <article key={id} className="rounded-lg border border-border bg-background p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{name}</p><p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{id}</p></div><div className="flex gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{label(level)}</span><span className="rounded-full border border-border px-2 py-1 text-[11px]">{label(category)}</span></div></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{instruction}</p></article>)}</div></div>}
      {!isGemini && !isGroq && <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {levelCounts.map(({ level, count }) => <div key={level} className="rounded-lg border border-border bg-background p-3">
          <p className="text-xs text-muted-foreground">{label(level)}</p><p className="mt-1 text-xl font-semibold tabular-nums">{count}</p>
        </div>)}
        {!utilities.length && !isGemini && <p className="col-span-full rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No task utilities are assigned to this model.</p>}
      </div>}
      {!isGemini && !isGroq && utilities.length > 0 && <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Available task types</p>
        <div className="flex flex-wrap gap-2">{utilities.map((item) => <span key={item.id} className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs">{label(item.name || item.id)}</span>)}</div>
      </div>}
    </div>}

    {activeTab === "utilities" && <div className="space-y-3">
      {isGroq && <div className="space-y-2"><div className="rounded-lg border border-border bg-background p-3"><p className="text-sm font-medium">Model-specific utility catalogue</p><p className="mt-1 text-xs text-muted-foreground">{groqTasks.length} registered utility descriptors for {model.name || model.key}.</p><input type="search" value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search utility name, ID, category or instruction…" className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" /><UtilityFileMapping model={model} /></div><div className="max-h-[28rem] space-y-2 overflow-y-auto">{groqTasks.filter(([id,name,level,category,instruction])=>!search.trim()||[id,name,level,category,instruction].some((value)=>value.toLowerCase().includes(search.trim().toLowerCase()))).map(([id,name,level,category,instruction])=><article key={id} className="rounded-lg border border-border bg-background p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{name}</p><p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{id}</p></div><div className="flex gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{label(level)}</span><span className="rounded-lg border border-border px-2 py-1 text-[11px]">{label(category)}</span></div></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{instruction}</p></article>)}</div></div>}
      {isGemini && <div className="space-y-2"><div className="rounded-lg border border-border bg-background p-3"><p className="text-sm font-medium">Model-specific utility catalogue</p><p className="mt-1 text-xs text-muted-foreground">{geminiTasks.length} registered utility descriptors for {model.name || model.key}.</p><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search utility name, ID, category or instruction…" className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" /><UtilityFileMapping model={model} /></div><div className="max-h-[28rem] space-y-2 overflow-y-auto">{geminiTasks.filter(([id,name,level,category,instruction]) => !search.trim() || [id,name,level,category,instruction].some((value) => value.toLowerCase().includes(search.trim().toLowerCase()))).map(([id,name,level,category,instruction]) => <article key={id} className="rounded-lg border border-border bg-background p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{name}</p><p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{id}</p></div><div className="flex gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{label(level)}</span><span className="rounded-full border border-border px-2 py-1 text-[11px]">{label(category)}</span></div></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{instruction}</p></article>)}</div></div>}
      {!isGemini && !isGroq && <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search utilities by name, level or category…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />}
      {!isGemini && !isGroq && <div className="max-h-[28rem] space-y-2 overflow-y-auto">
        {filteredUtilities.map((item) => <article key={item.id} className="rounded-lg border border-border bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm font-medium">{item.name || label(item.id)}</p><p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{item.id}</p></div>
            <div className="flex gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{label(item.taskLevel)}</span><span className="rounded-full border border-border px-2 py-1 text-[11px]">{label(item.category)}</span></div>
          </div>
          <UtilityFileMapping model={model} />
        </article>)}
        {!filteredUtilities.length && <p className="p-4 text-center text-sm text-muted-foreground">No matching utilities.</p>}
      </div>}
    </div>}

    {activeTab === "files" && <div className="space-y-3">
      <FileSupport model={model} />
      {isGroq && <ResourceFileMapping title="Model capability, processing setup & test files" description="Groq catalogue metadata declares text or audio modalities; the setup factory exposes chat, moderation and Whisper operations." files={[GROQ_UTILITY_FILES.utility,...GROQ_UTILITY_FILES.setup,...GROQ_UTILITY_FILES.tests]} note="Modality metadata does not guarantee every file extension, MIME type, size limit or audio container. Caller-supplied audio is forwarded to Whisper." />}
      {isGemini
        ? <ResourceFileMapping title="Model capability, processing setup & test files" description="The model catalogue declares modalities, while the setup factory provides generation, TTS, embedding and other capability-specific setup methods." files={[GEMINI_UTILITY_FILES.utility, ...GEMINI_UTILITY_FILES.setup, ...GEMINI_UTILITY_FILES.tests]} note="File extensions and complete MIME compatibility are not inferred from model modality metadata or a minimal API probe." />
        : <ResourceFileMapping title="File capability, processing setup & test files" description="These files define accepted input formats, validate supported image/PDF content blocks, and connect requests to the Anthropic API." files={FILE_CAPABILITY_FILES} note="Audio, video and Office documents are not presented as direct Claude Haiku inputs; no unsupported file conversion is implied." />}
    </div>}

    {activeTab === "uses" && <div className="space-y-3">
      {isGroq && <><ResourceFileMapping title="Utility usage & execution flow files" description="The utility validates model/task/input, builds the request and invokes the corresponding method on the matching Groq model setup." files={[GROQ_UTILITY_FILES.utility,...GROQ_UTILITY_FILES.setup,...GROQ_UTILITY_FILES.tests]} note="Provider response is returned; not yet integrated into the Aether Task Execution Pipeline." /><div className="rounded-lg border border-border bg-background p-3"><p className="text-sm font-medium">How this model's utilities are used</p><p className="mt-1 text-xs text-muted-foreground">Task ID and input are validated, then routed to the matching model setup operation.</p><div className="mt-3 space-y-2 text-xs"><p><strong>Execution method:</strong> {model.capability === "chat-completion" ? "modelSetup.generateContent({ messages, ...options })" : model.capability === "moderation" ? "modelSetup.moderateContent({ messages, ...options })" : model.capability === "transcription-and-translation" ? "modelSetup.transcribeAudio({ file, ...options }) / modelSetup.translateAudio({ file, ...options })" : model.capability === "transcription" ? "modelSetup.transcribeAudio({ file, ...options })" : "No utility execution method is registered."}</p><p><strong>Input:</strong> {model.capability === "chat-completion" || model.capability === "moderation" ? "Non-empty messages array or text string." : "Caller-supplied audio file/stream; this utility does not parse or store audio."}</p><p><strong>Output:</strong> Provider response from the matching Groq setup method.</p></div><UtilityFileMapping model={model} /></div></>}

      {isGemini
        ? <ResourceFileMapping title="Utility usage & execution flow files" description="The Gemini utility service builds a model-specific request and routes it to generateContent, generateSpeech or embedContent on the matching setup." files={[GEMINI_UTILITY_FILES.utility, ...GEMINI_UTILITY_FILES.setup, ...GEMINI_UTILITY_FILES.tests]} note="Utilities return provider responses; this does not claim full integration into the Aether Task Execution Pipeline." />
        : !isGroq ? <ResourceFileMapping title="Utility usage & execution flow files" description="The request builder creates a model-ready task request; the model catalogue attaches utilities to Haiku; the provider registry exposes model setup; the Anthropic adapter sends the request." files={USAGE_FLOW_FILES} note="This documents the current utility-to-provider path; it does not claim every utility is integrated into every Aether task workflow." /> : null}
      {isGemini
        ? <div className="rounded-lg border border-border bg-background p-3"><p className="text-sm font-medium">How this model's utilities are used</p><p className="mt-1 text-xs text-muted-foreground">Task ID and input are validated, a model-specific request is built, and the matching setup method is called.</p><div className="mt-3 space-y-2 text-xs"><p><strong>Execution method:</strong> {model.capability === "generation" || model.capability === "robotics" ? "modelSetup.generateContent(contents, generationConfig)" : model.capability === "text-to-speech" ? "modelSetup.generateSpeech(text, voiceName)" : model.capability === "embeddings" ? "modelSetup.embedContent(contents, taskType, outputDimensionality)" : "No utility execution method is registered."}</p><p><strong>Input shape:</strong> {model.capability === "text-to-speech" ? "Non-empty text string; optional voice name." : model.capability === "embeddings" ? "Non-empty text or caller-supplied multimodal contents array." : "Non-empty text or caller-supplied contents array."}</p><p><strong>Output:</strong> Provider response plus normalized text, candidates or embeddings fields, as applicable.</p></div><UtilityFileMapping model={model} /><p className="mt-2 text-xs text-muted-foreground">This utility module is not yet integrated into the Aether Task Execution Pipeline.</p></div>
        : !isGroq ? <>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search utility instructions…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
          <div className="max-h-[28rem] space-y-2 overflow-y-auto">
            {filteredUtilities.map((item) => <article key={item.id} className="rounded-lg border border-border bg-background p-3">
              <p className="text-sm font-semibold">{item.name || label(item.id)}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.instruction || "No usage instructions are registered for this utility."}</p>
            </article>)}
            {!filteredUtilities.length && <p className="p-4 text-center text-sm text-muted-foreground">No matching usage instructions.</p>}
          </div>
        </> : null}
    </div>}
  </div>;
}
