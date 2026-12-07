/**
 * Prompt-AI setup catalogue.
 *
 * These entries describe setup engines only. They do not imply that an engine
 * is installed, configured, reachable, enabled, or selected for runtime use.
 * Prompt generation/optimization execution is intentionally out of scope here.
 */
export const PROMPT_PROVIDER_SETUP_REGISTRY = Object.freeze([
  Object.freeze({
    id: "internal-prompt-builder",
    name: "Internal Prompt Builder",
    category: "deterministic-prompt-setup",
    setupKind: "BUILT_IN",
    purpose: ["prompt-structuring", "instruction-deduplication", "context-filtering"],
    runtime: "node",
    dependencies: [],
    detection: "always-available",
    tokenCost: "NO_EXTERNAL_MODEL_TOKENS",
    notes: "Baseline setup; uses deterministic rules and does not call an AI provider.",
  }),
  Object.freeze({
    id: "llmlingua-2",
    name: "Microsoft LLMLingua-2",
    category: "prompt-compression",
    setupKind: "LOCAL_MODEL",
    purpose: ["prompt-compression", "context-compression"],
    runtime: "python",
    pythonModule: "llmlingua",
    pythonDistribution: "llmlingua",
    model: "microsoft/llmlingua-2-xlm-roberta-large-meetingbank",
    detection: "python-module",
    tokenCost: "LOCAL_INFERENCE",
    notes: "Local compression engine; quality and savings must be evaluated against the original prompt.",
    officialUrl: "https://github.com/microsoft/LLMLingua",
  }),
  Object.freeze({
    id: "dspy",
    name: "DSPy",
    category: "prompt-optimization-framework",
    setupKind: "LOCAL_FRAMEWORK",
    purpose: ["prompt-program-optimization", "offline-prompt-tuning"],
    runtime: "python",
    pythonModule: "dspy",
    pythonDistribution: "dspy",
    detection: "python-module",
    tokenCost: "OPTIMIZATION_RUNS_MAY_USE_MODEL_TOKENS",
    notes: "Optimization framework, not a per-request prompt compressor; optimization runs can call configured language models.",
    officialUrl: "https://github.com/stanfordnlp/dspy",
  }),
]);

export function getPromptProviderSetupById(id) {
  return PROMPT_PROVIDER_SETUP_REGISTRY.find((item) => item.id === id) ?? null;
}
