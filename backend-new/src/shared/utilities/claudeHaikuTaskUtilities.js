import { CLAUDE_HAIKU_5_5_CAPABILITIES } from "../../modules/ai/providers/anthropic/claudeHaikuCapabilities.js";

const TASKS = [
  ["answer", "Answer", "Answer the user's question accurately and directly. State uncertainty when needed."],
  ["explain", "Explain", "Explain the topic clearly at the requested level, using examples where useful."],
  ["summarize", "Summarize", "Summarize the supplied content, preserving the important facts and conclusions."],
  ["analyze", "Analyze", "Analyze the supplied material systematically. Separate evidence, inference, risks and conclusions."],
  ["compare", "Compare", "Compare the supplied items using relevant criteria and clearly state similarities and differences."],
  ["extract", "Extract information", "Extract the requested facts faithfully. Do not infer missing values."],
  ["classify", "Classify", "Classify the supplied content using the requested labels. Explain ambiguous cases when no schema is provided."],
  ["translate", "Translate", "Translate faithfully while preserving meaning, tone, names, numbers and formatting."],
  ["rewrite", "Rewrite", "Rewrite the supplied content for the requested audience, tone and purpose without changing its intended meaning."],
  ["proofread", "Proofread", "Correct grammar, spelling, punctuation and clarity while preserving the author's meaning."],
  ["brainstorm", "Brainstorm", "Generate diverse, relevant ideas. Avoid duplicates and briefly explain each idea."],
  ["plan", "Plan", "Create an actionable plan with ordered steps, dependencies, risks and completion criteria."],
  ["reason", "Reason through a problem", "Solve the problem carefully. Present the key reasoning and a verifiable conclusion, without exposing hidden chain-of-thought."],
  ["code_generate", "Generate code", "Produce correct, maintainable code that follows the stated language, environment and constraints."],
  ["code_review", "Review code", "Review the supplied code for correctness, security, maintainability and performance. Prioritize actionable findings."],
  ["debug", "Debug code", "Diagnose the reported failure from the supplied evidence. Identify likely root cause and provide a minimal fix."],
  ["image_understanding", "Understand images", "Describe and analyze the supplied images. Distinguish directly visible evidence from uncertain interpretation."],
  ["pdf_analysis", "Analyze PDF", "Analyze the supplied PDF, including text, tables, charts and page visuals. Refer to page numbers where useful."],
  ["structured_extract", "Structured extraction", "Extract the requested information into the exact JSON schema supplied by the caller."],
  ["data_transform", "Transform data", "Transform the supplied data into the requested structure while preserving values and reporting any lossy changes."],
  ["tool_selection", "Select tools", "Determine whether one of the supplied tools is needed. If so, call only an appropriate tool with valid arguments; otherwise answer directly."],
];

export const CLAUDE_HAIKU_TASK_UTILITIES = Object.freeze(TASKS.map(([id, name, instruction]) =>
  Object.freeze({ id, name, instruction, providerId: "anthropic", model: CLAUDE_HAIKU_5_5_CAPABILITIES.model })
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
