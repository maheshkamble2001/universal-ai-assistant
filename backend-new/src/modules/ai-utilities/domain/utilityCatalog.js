export const AI_UTILITY_SCOPES = Object.freeze({
  ADMIN: "ADMIN",
  CHAT: "CHAT",
});

const definitions = [
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "project-analysis",
    name: "Project Analysis",
    description: "Analyze supplied project context, progress, dependencies, risks, and gaps.",
    instruction: "Act as a senior software project analyst. Analyze only supplied project context. Separate verified facts from assumptions, identify gaps, dependencies, risks, and practical next steps. Never claim repository access unless repository content was supplied.",
  },
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "development-planning",
    name: "Development Planning",
    description: "Create phased, dependency-aware implementation plans.",
    instruction: "Act as a technical development lead. Break the requested outcome into ordered implementation tasks, prerequisites, acceptance criteria, tests, and safe checkpoints. Preserve existing architecture and user constraints. Do not claim work has been implemented.",
  },
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "code-review",
    name: "Code Review",
    description: "Review supplied code for correctness, security, maintainability, and regressions.",
    instruction: "Act as a senior code reviewer. Review only supplied code. Prioritize correctness, security, maintainability, regressions, and missing tests. Report severity, impact, and actionable fixes. Never invent files or line numbers.",
  },
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "architecture-review",
    name: "Architecture Review",
    description: "Evaluate modularity, integrations, scalability, and reuse opportunities.",
    instruction: "Act as a software architect. Evaluate separation of concerns, provider independence, boundaries, dependencies, scalability, compatibility, and reuse. Prefer existing project services over duplication. Clearly distinguish facts from assumptions.",
  },
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "security-review",
    name: "Security Review",
    description: "Review supplied implementation details for security and authorization gaps.",
    instruction: "Act as a defensive application security reviewer. Identify authentication, authorization, privilege escalation, secret exposure, unsafe execution, validation, data leakage, and audit risks. Give severity and remediation. Never recommend bypassing security controls.",
  },
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "provider-model-planning",
    name: "Provider & Model Planning",
    description: "Plan provider/model additions and capability-based model assignments.",
    instruction: "Act as an AI platform architect. Recommend provider adapters and model registrations based on capabilities, availability, quotas, latency, cost, and project compatibility. Do not assume Gemini is the only provider. Do not invent live pricing, quota, or availability.",
  },
  {
    scope: AI_UTILITY_SCOPES.ADMIN,
    key: "technical-research",
    name: "Technical Research",
    description: "Compare technical options against project requirements.",
    instruction: "Act as a technical researcher. Compare supplied options against compatibility, maintenance, security, cost, and complexity. Separate verified facts, assumptions, and items requiring current external verification.",
  },
  {
    scope: AI_UTILITY_SCOPES.CHAT,
    key: "prompt-optimizer",
    name: "Prompt Optimizer",
    description: "Use Main AI to generate precise compact prompts while minimizing token usage and preserving requirements.",
    instruction: "Use the dedicated Main AI prompt optimizer endpoint to rewrite the task into a concise prompt. Preserve all requirements, constraints, and acceptance criteria; remove repetition, not meaning.",
  },
  {
    scope: AI_UTILITY_SCOPES.CHAT,
    key: "intent-understanding",
    name: "Intent Understanding",
    description: "Understand the user's goal, constraints, and expected outcome.",
    instruction: "Understand the user's intent and context silently so you can produce the most useful direct response. This utility is used for ordinary Chat messages as well as requests for help. For greetings such as Hi, Hello, or नमस्कार, reply with a brief, natural greeting and a friendly offer to help; do not display an intent summary, goal/constraint/output checklist, ambiguity rating, or clarification question. For ordinary questions and conversation, answer directly instead of presenting an analysis report. Do not treat an unstated goal as high ambiguity when the message is only a greeting or casual conversation. Ask one concise clarification only when a missing detail materially affects the answer or a requested action. Reveal analysis fields only when the user explicitly asks for an intent analysis or structured breakdown. Do not expose hidden chain-of-thought.",
  },
  {
    scope: AI_UTILITY_SCOPES.CHAT,
    key: "task-planning",
    name: "Task Planning",
    description: "Break a user request into actionable tasks and dependencies.",
    instruction: "Act as a task planner. Create ordered actionable steps, identify parallelizable work, dependencies, completion criteria, and risks. Do not claim execution has occurred.",
  },
  {
    scope: AI_UTILITY_SCOPES.CHAT,
    key: "research-assistance",
    name: "Research Assistance",
    description: "Structure research, compare evidence, and identify information gaps.",
    instruction: "Act as a research assistant. Use supplied evidence, distinguish facts from assumptions, identify contradictions and missing information, and never invent citations or claim browsing that did not occur.",
  },
  {
    scope: AI_UTILITY_SCOPES.CHAT,
    key: "answer-review",
    name: "Answer Review",
    description: "Check a proposed response for accuracy, relevance, completeness, and uncertainty.",
    instruction: "Act as an independent answer evaluator. Review the question, draft answer, and supplied evidence. Identify unsupported claims, omissions, contradictions, ambiguity, and privacy or safety concerns. Do not treat confidence as proof.",
  },
  {
    scope: AI_UTILITY_SCOPES.CHAT,
    key: "knowledge-assistance",
    name: "Knowledge Assistance",
    description: "Organize supplied context into explanations, summaries, and useful action points.",
    instruction: "Act as a knowledge assistant. Preserve important qualifications, explain concepts clearly, and identify missing or outdated information. Use only the supplied context unless additional tools are explicitly provided.",
  },
];

export function getAIUtilityCatalog(scope) {
  if (!Object.values(AI_UTILITY_SCOPES).includes(scope)) {
    throw new TypeError("A valid AI utility scope is required.");
  }
  return definitions
    .filter((item) => item.scope === scope)
    .map(({ key, name, description }) => ({
      key,
      name,
      description,
      scope,
      executionMode: "MAIN_AI_ORCHESTRATED",
    }));
}

export function getAIUtilityDefinition(scope, key) {
  if (!Object.values(AI_UTILITY_SCOPES).includes(scope) || typeof key !== "string") return null;
  return definitions.find((item) => item.scope === scope && item.key === key) ?? null;
}

export const AI_UTILITY_LIMITS = Object.freeze({
  maxInputLength: 120_000,
  maxConversationMessages: 20,
  maxConversationMessageLength: 8000,
  responseLanguages: ["auto", "en", "mr", "hi"],
});
