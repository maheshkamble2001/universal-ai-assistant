import { getGoogleAIModelByKey } from "../../modules/ai/providers/google-gemini/catalog/model-catalog.js";

const GENERATION_TASKS = [
  ["answer","Answer","Answer directly and accurately; distinguish known facts from uncertainty.","micro","communication"],
  ["explain","Explain","Explain the supplied topic at the requested level with useful examples.","micro","communication"],
  ["summarize","Summarize","Summarize supplied content while preserving key facts and caveats.","small","analysis"],
  ["analyze","Analyze","Analyze supplied information; separate evidence, assumptions, risks and conclusions.","medium","analysis"],
  ["compare","Compare","Compare the supplied options against relevant criteria.","small","analysis"],
  ["extract","Extract information","Extract requested facts without inventing missing values.","small","extraction"],
  ["classify","Classify","Classify the supplied content using the requested labels and explain ambiguity.","small","classification"],
  ["translate","Translate","Translate faithfully while preserving meaning, names, numbers and tone.","micro","language"],
  ["rewrite","Rewrite","Rewrite for the requested audience and tone without changing the facts.","micro","writing"],
  ["proofread","Proofread","Correct language and clarity while preserving the author's meaning.","micro","writing"],
  ["brainstorm","Brainstorm","Generate diverse, relevant ideas and avoid duplicates.","small","ideation"],
  ["outline","Create outline","Create a logical outline with clear hierarchy.","small","planning"],
  ["plan","Plan","Create actionable steps, dependencies, risks and completion criteria.","medium","planning"],
  ["reason","Reason through a problem","Solve the supplied problem and present a concise, verifiable rationale.","medium","reasoning"],
  ["code_generate","Generate code","Generate maintainable code for the specified language, runtime and constraints.","medium","software"],
  ["code_review","Review code","Review supplied code for correctness, security, maintainability and performance.","medium","software"],
  ["debug","Debug code","Diagnose the supplied failure from evidence and propose a minimal fix.","medium","software"],
  ["structured_extract","Structured extraction","Return the requested information in the supplied JSON structure.","small","data"],
  ["data_transform","Transform data","Transform supplied data while preserving values and identifying lossy changes.","small","data"],
  ["generate_test_cases","Generate test cases","Create positive, negative, boundary and regression test cases.","medium","software"],
  ["requirements_analysis","Analyze requirements","Derive requirements and acceptance criteria from supplied context.","medium","analysis"],
  ["risk_assessment","Assess risks","Identify risks, likelihood, impact, mitigations and unknowns.","medium","risk"],
  ["project_plan","Create project plan","Create scope, phases, deliverables, dependencies, milestones and acceptance criteria.","large","planning"],
  ["technical_architecture","Design technical architecture","Propose components, boundaries, data flows, interfaces, security and trade-offs.","large","software"],
  ["workflow_design","Design workflow","Define actors, stages, inputs, outputs, decisions, exceptions and completion criteria.","large","workflow"],
  ["task_decomposition","Decompose complex task","Break the objective into ordered subtasks with dependencies and completion criteria.","complex","orchestration"],
  ["root_cause_analysis","Perform root-cause analysis","Evaluate competing hypotheses against supplied evidence and propose corrective actions.","complex","analysis"],
  ["execution_blueprint","Create execution blueprint","Create an end-to-end work breakdown with prerequisites, roles, quality gates and acceptance criteria.","complex","orchestration"],
];
const ROBOTICS_TASKS = [
  ["scene_understanding","Understand a scene","Describe relevant objects, spatial relationships and visible state from supplied scene input.","small","robotics"],
  ["spatial_reasoning","Reason about spatial relationships","Reason about positions, distances, orientations and spatial constraints using only supplied evidence.","medium","robotics"],
  ["robotics_task_plan","Plan a robotics task","Produce a high-level task plan with preconditions, ordered actions, safety checks and completion criteria. Do not claim physical execution.","large","robotics"],
  ["embodied_instruction_analysis","Analyze embodied instructions","Convert natural-language instructions into explicit goals, constraints and unresolved ambiguities.","medium","robotics"],
];
const TTS_TASKS = [
  ["text_to_speech","Generate speech","Convert supplied text into speech audio using the configured model's speech generation capability.","small","audio"],
  ["spoken_content","Prepare spoken content","Prepare clean spoken wording with pronunciation-friendly punctuation while preserving meaning.","micro","audio"],
];
const EMBEDDING_TASKS = [
  ["text_embedding","Create text embedding","Create an embedding for supplied text for semantic similarity or retrieval.","small","embeddings"],
  ["multimodal_embedding","Create multimodal embedding","Create an embedding from supported content supplied to the model setup; do not assume unsupported file formats.","medium","embeddings"],
  ["embedding_batch","Prepare embedding batch","Prepare a validated collection of independent inputs for embedding and preserve input order.","medium","embeddings"],
];
const MODEL_TASK_GROUPS = Object.freeze({
  "gemini-robotics-er-2-preview": [...GENERATION_TASKS, ...ROBOTICS_TASKS],
  "gemini-3-6-flash": GENERATION_TASKS,
  "gemini-3-1-flash-lite": GENERATION_TASKS,
  "gemini-3-1-flash-tts": TTS_TASKS,
  "gemma-4-26b": GENERATION_TASKS,
  "gemma-4-31b": GENERATION_TASKS,
  "gemini-3-flash": GENERATION_TASKS,
  "gemini-2-5-flash-tts": TTS_TASKS,
  "gemini-embedding-2": EMBEDDING_TASKS,
});
function freezeTasks(modelKey, tasks) {
  const model = getGoogleAIModelByKey(modelKey);
  if (!model) throw new RangeError(`Unknown Google Gemini model: ${modelKey}`);
  return Object.freeze(tasks.map(([id, name, instruction, taskLevel, category]) =>
    Object.freeze({ id, name, instruction, taskLevel, category, providerId: "google-gemini", modelKey, model: model.apiModelId, capability: model.capability })
  ));
}
export const GOOGLE_GEMINI_TASK_UTILITIES = Object.freeze(
  Object.fromEntries(Object.entries(MODEL_TASK_GROUPS).map(([key, tasks]) => [key, freezeTasks(key, tasks)]))
);
const TASK_MAPS = new Map(Object.entries(GOOGLE_GEMINI_TASK_UTILITIES).map(([key, tasks]) =>
  [key, new Map(tasks.map((task) => [task.id, task]))]
));
export function listGoogleGeminiTaskUtilities(modelKey) {
  return GOOGLE_GEMINI_TASK_UTILITIES[modelKey] ?? Object.freeze([]);
}
export function buildGoogleGeminiTaskRequest({ modelKey, taskId, input, contents, generationConfig = {}, voiceName, taskType, outputDimensionality } = {}) {
  const task = TASK_MAPS.get(modelKey)?.get(taskId);
  if (!task) throw new RangeError(`Unknown Google Gemini task utility '${taskId}' for model '${modelKey}'.`);
  if (task.capability === "text-to-speech") {
    if (typeof input !== "string" || !input.trim()) throw new TypeError("input must be a non-empty string for this utility.");
    if (contents !== undefined) throw new TypeError("contents is not accepted for TTS utilities; use input.");
    return Object.freeze({ modelKey, taskId, capability: task.capability, instruction: task.instruction, input: input.trim(),
      ...(voiceName ? { voiceName } : {}) });
  }
  if (task.capability === "embeddings") {
    if (input !== undefined && contents !== undefined) throw new TypeError("Provide either input or contents, not both.");
    const embeddingContents = contents ?? input;
    if (typeof embeddingContents === "string" && !embeddingContents.trim()) throw new TypeError("input must not be empty.");
    if (typeof embeddingContents !== "string" && (!Array.isArray(embeddingContents) || embeddingContents.length === 0)) {
      throw new TypeError("Embedding input must be a non-empty string or non-empty contents array.");
    }
    return Object.freeze({ modelKey, taskId, capability: task.capability, instruction: task.instruction, contents: embeddingContents,
      ...(taskType ? { taskType } : {}), ...(outputDimensionality ? { outputDimensionality } : {}) });
  }
  if (contents !== undefined && input !== undefined) throw new TypeError("Provide either input or contents, not both.");
  const source = contents ?? input;
  if (typeof source !== "string" && !Array.isArray(source)) throw new TypeError("input must be a string or contents must be an array.");
  if (typeof source === "string" && !source.trim()) throw new TypeError("input must not be empty.");
  if (Array.isArray(source) && source.length === 0) throw new TypeError("contents must not be empty.");
  if (!generationConfig || typeof generationConfig !== "object" || Array.isArray(generationConfig)) throw new TypeError("generationConfig must be an object.");
  const parts = typeof source === "string" ? [{ text: source }] : source;
  return Object.freeze({ modelKey, taskId, capability: task.capability,
    contents: [{ role: "user", parts: [{ text: task.instruction }, ...parts] }],
    generationConfig: Object.freeze({ ...generationConfig }) });
}
export function createGoogleGeminiTaskUtilityService({ modelKey, modelSetup } = {}) {
  const tasks = listGoogleGeminiTaskUtilities(modelKey);
  if (!tasks.length) throw new RangeError(`No verified task utilities are registered for Google Gemini model '${modelKey}'.`);
  if (!modelSetup || typeof modelSetup !== "object") throw new TypeError("modelSetup is required.");
  const capability = tasks[0].capability;
  if (capability === "generation" || capability === "robotics") {
    if (typeof modelSetup.generateContent !== "function") throw new TypeError("modelSetup.generateContent is required for this model.");
  } else if (capability === "text-to-speech") {
    if (typeof modelSetup.generateSpeech !== "function") throw new TypeError("modelSetup.generateSpeech is required for this model.");
  } else if (capability === "embeddings") {
    if (typeof modelSetup.embedContent !== "function") throw new TypeError("modelSetup.embedContent is required for this model.");
  }
  return Object.freeze({
    list: () => tasks,
    get: (taskId) => TASK_MAPS.get(modelKey)?.get(taskId) ?? null,
    async execute(request) {
      const payload = buildGoogleGeminiTaskRequest({ ...request, modelKey });
      let response;
      if (payload.capability === "text-to-speech") {
        response = await modelSetup.generateSpeech({ text: payload.input, ...(payload.voiceName ? { voiceName: payload.voiceName } : {}) });
      } else if (payload.capability === "embeddings") {
        response = await modelSetup.embedContent({ contents: payload.contents, ...(payload.taskType ? { taskType: payload.taskType } : {}), ...(payload.outputDimensionality ? { outputDimensionality: payload.outputDimensionality } : {}) });
      } else {
        response = await modelSetup.generateContent({ contents: payload.contents, generationConfig: payload.generationConfig });
      }
      return Object.freeze({ modelKey, taskId: payload.taskId, capability: payload.capability, response,
        text: typeof response?.text === "string" ? response.text : "", candidates: response?.candidates ?? [],
        embeddings: response?.embeddings ?? response?.embedding ?? null });
    },
  });
}
