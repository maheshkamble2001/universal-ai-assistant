import { CLAUDE_HAIKU_5_5_CAPABILITIES } from "../../modules/ai/providers/anthropic/claudeHaikuCapabilities.js";

const TASKS = [
  ["answer","Answer","Answer accurately and directly; state uncertainty when needed.","micro","communication"],
  ["explain","Explain","Explain clearly at the requested level with useful examples.","micro","communication"],
  ["summarize","Summarize","Summarize supplied content while preserving important facts and conclusions.","small","analysis"],
  ["analyze","Analyze","Analyze systematically; separate evidence, inference, risks and conclusions.","medium","analysis"],
  ["compare","Compare","Compare items using relevant criteria and state similarities and differences.","small","analysis"],
  ["extract","Extract information","Extract requested facts faithfully; do not infer missing values.","small","extraction"],
  ["classify","Classify","Classify content using requested labels and flag ambiguity.","small","classification"],
  ["translate","Translate","Translate faithfully while preserving meaning, tone, names, numbers and formatting.","micro","language"],
  ["rewrite","Rewrite","Rewrite for the requested audience, tone and purpose without changing meaning.","micro","writing"],
  ["proofread","Proofread","Correct grammar, spelling, punctuation and clarity while preserving meaning.","micro","writing"],
  ["brainstorm","Brainstorm","Generate diverse relevant ideas, avoid duplicates and briefly explain each.","small","ideation"],
  ["plan","Plan","Create actionable steps, dependencies, risks and completion criteria.","medium","planning"],
  ["reason","Reason through a problem","Solve carefully and present key reasoning and a verifiable conclusion without hidden chain-of-thought.","medium","reasoning"],
  ["code_generate","Generate code","Produce maintainable code following stated language, environment and constraints.","medium","software"],
  ["code_review","Review code","Review correctness, security, maintainability and performance; prioritize actionable findings.","medium","software"],
  ["debug","Debug code","Diagnose failures from supplied evidence and provide a minimal fix.","medium","software"],
  ["image_understanding","Understand images","Analyze supplied images; distinguish visible evidence from uncertain interpretation.","small","multimodal"],
  ["pdf_analysis","Analyze PDF","Analyze supplied PDF text, tables, charts and page visuals; cite page numbers when useful.","small","documents"],
  ["structured_extract","Structured extraction","Extract requested information into the exact supplied JSON schema.","small","data"],
  ["data_transform","Transform data","Transform supplied data while preserving values and reporting lossy changes.","small","data"],
  ["tool_selection","Select tools","Choose only supplied appropriate tools; otherwise answer directly.","small","tools"],
  ["shorten","Shorten text","Shorten supplied text while preserving essential meaning.","micro","writing"],
  ["expand","Expand text","Expand supplied points into clear prose without inventing facts.","micro","writing"],
  ["change_tone","Change tone","Adjust tone while preserving meaning and facts.","micro","writing"],
  ["format_text","Format text","Format supplied content into a requested readable structure.","micro","writing"],
  ["generate_title","Generate title","Create concise relevant titles for supplied content.","micro","writing"],
  ["extract_keywords","Extract keywords","Extract relevant keywords and phrases from supplied content.","micro","extraction"],
  ["detect_sentiment","Detect sentiment","Identify expressed sentiment and cite textual signals.","micro","classification"],
  ["detect_intent","Detect intent","Identify likely communicative intent and flag ambiguity.","micro","classification"],
  ["outline","Create outline","Create a logical outline with sections and hierarchy.","small","planning"],
  ["key_points","Identify key points","Identify central points, supporting details and caveats.","small","extraction"],
  ["faq_generate","Generate FAQs","Create useful source-grounded questions and answers.","small","writing"],
  ["email_draft","Draft email","Draft an email using supplied purpose, facts and tone.","small","writing"],
  ["meeting_notes","Structure meeting notes","Turn supplied notes into topics, decisions and action items.","small","productivity"],
  ["action_items","Extract action items","Extract actions, owners and deadlines only when stated.","small","extraction"],
  ["generate_test_cases","Generate test cases","Create positive, negative, boundary and regression test cases.","medium","software"],
  ["requirements_analysis","Analyze requirements","Derive functional and non-functional requirements and acceptance criteria.","medium","analysis"],
  ["write_sop","Write procedure","Create repeatable procedures with prerequisites, steps and exceptions.","medium","documentation"],
  ["create_proposal","Create proposal","Prepare a structured proposal grounded in supplied facts and goals.","medium","writing"],
  ["decision_matrix","Build decision matrix","Compare options against explicit criteria, weights and evidence.","medium","decision"],
  ["risk_assessment","Assess risks","Identify risks, likelihood, impact, mitigations and uncertainty.","medium","risk"],
  ["research_synthesis","Synthesize research","Synthesize supplied sources only; identify evidence gaps without claiming to browse.","medium","research"],
  ["document_review","Review document","Review supplied documents for completeness, consistency and clarity.","medium","documents"],
  ["sql_assistance","Assist with SQL","Draft or review SQL using supplied schema; do not claim execution.","medium","data"],
  ["data_quality_review","Review data quality","Identify missing, inconsistent, duplicate or invalid supplied data.","medium","data"],
  ["presentation_outline","Plan presentation","Create slide-by-slide narrative, key messages and evidence suggestions.","medium","communication"],
  ["learning_plan","Create learning plan","Create staged learning objectives, practice and checkpoints.","medium","learning"],
  ["long_document_synthesis","Synthesize long documents","Synthesize supplied document content while retaining source distinctions and conflicts.","large","documents"],
  ["project_plan","Create project plan","Build scope, phases, deliverables, dependencies, milestones, risks and acceptance criteria.","large","planning"],
  ["technical_architecture","Design technical architecture","Propose components, boundaries, data flows, interfaces, security and trade-offs from supplied constraints.","large","software"],
  ["business_strategy","Develop strategy","Develop strategic options, priorities, risks and measures from supplied context.","large","strategy"],
  ["comprehensive_report","Create comprehensive report","Produce executive summary, evidence, analysis, options and limitations.","large","writing"],
  ["workflow_design","Design workflow","Design actors, stages, inputs, outputs, decisions, exceptions and completion conditions.","large","workflow"],
  ["migration_plan","Plan migration","Create safe sequencing, compatibility, rollback and validation plans.","large","software"],
  ["systematic_code_change","Plan code change","Break broad code changes into scoped implementation and verification steps.","large","software"],
  ["knowledge_synthesis","Synthesize knowledge","Combine supplied inputs into a structured brief preserving provenance and uncertainty.","large","knowledge"],
  ["goal_roadmap","Create goal roadmap","Translate broad goals into outcomes, milestones and measurable checkpoints.","large","planning"],
  ["task_decomposition","Decompose complex task","Break complex objectives into ordered subtasks with dependencies and completion criteria.","complex","orchestration"],
  ["multi_step_solution","Design multi-step solution","Develop staged solutions with decisions, alternatives, risks and validation gates.","complex","reasoning"],
  ["root_cause_analysis","Perform root-cause analysis","Analyze supplied evidence, test competing hypotheses and propose corrective actions.","complex","analysis"],
  ["complex_decision_analysis","Analyze complex decision","Structure high-impact decisions around constraints, trade-offs and uncertainty.","complex","decision"],
  ["program_roadmap","Create program roadmap","Create multi-workstream roadmaps with governance, dependencies and checkpoints.","complex","planning"],
  ["multi_source_consistency","Check cross-source consistency","Find contradictions, duplicated claims and gaps across supplied sources.","complex","analysis"],
  ["tool_orchestration_plan","Plan tool orchestration","Sequence only supplied tools with validated inputs, outputs and recovery paths.","complex","tools"],
  ["solution_architecture_review","Review solution architecture","Evaluate architecture against requirements, security and quality attributes.","complex","software"],
  ["execution_blueprint","Create execution blueprint","Create end-to-end work breakdown, prerequisites, roles, quality gates and acceptance criteria.","complex","orchestration"],
];

export const CLAUDE_HAIKU_TASK_UTILITIES = Object.freeze(TASKS.map(([id, name, instruction, taskLevel = "small", category = "general"]) =>
  Object.freeze({ id, name, instruction, taskLevel, category, providerId: "anthropic", model: CLAUDE_HAIKU_5_5_CAPABILITIES.model })
));

const TASK_BY_ID = new Map(CLAUDE_HAIKU_TASK_UTILITIES.map((task) => [task.id, task]));

function validateContentBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    throw new TypeError("contentBlocks must be a non-empty array.");
  }
  for (const block of blocks) {
    if (!block || typeof block !== "object" || Array.isArray(block)) {
      throw new TypeError("Each content block must be an object.");
    }
    if (block.type === "text" && typeof block.text === "string") continue;
    if (block.type === "image" && block.source?.type === "base64" &&
      CLAUDE_HAIKU_5_5_CAPABILITIES.input.images.includes(block.source.media_type) &&
      typeof block.source.data === "string") continue;
    if (block.type === "document" && block.source?.type === "base64" &&
      block.source.media_type === "application/pdf" && typeof block.source.data === "string") continue;
    throw new TypeError("Only text, supported base64 image, and base64 PDF document blocks are accepted by this Claude Haiku utility.");
  }
  return blocks;
}

export function buildClaudeHaikuTaskRequest({
  taskId, input, contentBlocks, context = [], outputSchema, tools, toolChoice,
  maxTokens = 4096, effort = "medium", system = "",
} = {}) {
  const task = TASK_BY_ID.get(taskId);
  if (!task) throw new RangeError(`Unknown Claude Haiku task utility: ${taskId}`);
  if (typeof input !== "string" && contentBlocks === undefined) {
    throw new TypeError("input must be a string when contentBlocks are not supplied.");
  }
  if (!Array.isArray(context) || context.some((item) =>
    !item || !["user", "assistant"].includes(item.role) ||
    !(typeof item.content === "string" || Array.isArray(item.content)))) {
    throw new TypeError("context must contain user or assistant messages.");
  }
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 128000) {
    throw new RangeError("maxTokens must be between 1 and 128000.");
  }
  if (!["low", "medium", "high", "max"].includes(effort)) {
    throw new RangeError("effort must be low, medium, high, or max.");
  }
  if (outputSchema !== undefined && (!outputSchema || typeof outputSchema !== "object" || Array.isArray(outputSchema))) {
    throw new TypeError("outputSchema must be a JSON Schema object.");
  }
  if (tools !== undefined && !Array.isArray(tools)) throw new TypeError("tools must be an array.");

  const userContent = contentBlocks === undefined
    ? [{ type: "text", text: input }]
    : validateContentBlocks(contentBlocks);
  if (contentBlocks !== undefined && typeof input === "string" && input.trim()) userContent.unshift({ type: "text", text: input });
  const systemParts = [task.instruction, system].filter(Boolean);
  const messages = [
    ...context.map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: userContent.length === 1 && userContent[0].type === "text" ? userContent[0].text : userContent },
  ];
  return Object.freeze({
    model: CLAUDE_HAIKU_5_5_CAPABILITIES.model,
    messages,
    maxTokens,
    thinking: { type: "adaptive" },
    effort,
    ...(systemParts.length ? { system: systemParts.join("\\n\\n") } : {}),
    ...(outputSchema ? { outputConfig: { format: { type: "json_schema", schema: outputSchema } } } : {}),
    ...(tools ? { tools } : {}),
    ...(toolChoice ? { toolChoice } : {}),
  });
}

export function createClaudeHaikuTaskUtilityService({ modelSetup } = {}) {
  if (!modelSetup || typeof modelSetup.generate !== "function") {
    throw new TypeError("modelSetup.generate is required.");
  }
  return Object.freeze({
    list: () => CLAUDE_HAIKU_TASK_UTILITIES,
    get: (taskId) => TASK_BY_ID.get(taskId) ?? null,
    async execute(request) {
      const payload = buildClaudeHaikuTaskRequest(request);
      const { system, ...modelInput } = payload;
      const messages = system ? [{ role: "system", content: system }, ...modelInput.messages] : modelInput.messages;
      const response = await modelSetup.generate({ ...modelInput, messages });
      const text = Array.isArray(response?.content)
        ? response.content.filter((block) => block.type === "text").map((block) => block.text).join("\\n").trim()
        : "";
      let parsed = null;
      if (request.outputSchema && text && response?.stop_reason === "end_turn") {
        try { parsed = JSON.parse(text); } catch { parsed = null; }
      }
      return Object.freeze({
        taskId: request.taskId, text, parsed,
        content: response?.content ?? [],
        stopReason: response?.stop_reason ?? null,
        usage: response?.usage ?? null,
        interactionId: response?.id ?? null,
      });
    },
  });
}
