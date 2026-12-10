export const UTILITY_SCOPES = Object.freeze({
  MANAGEMENT: "MASTER_ADMIN",
  AI_RUNTIME: "AI_RUNTIME",
});

const definitions = [
  {
    scope: UTILITY_SCOPES.MANAGEMENT,
    key: "project-analysis",
    name: "Project Analysis",
    description: "Analyze project requirements, structure, risks, and current progress from context supplied by the Master Admin.",
    capability: "text.generate",
    instruction: "Act as a senior software project analyst. Analyze only the project information supplied by the Master Admin. Identify current state, strengths, gaps, dependencies, risks, and practical next steps. Do not claim to have inspected repository files unless they are included in the supplied context. Do not modify code or configuration.",
  },
  {
    scope: UTILITY_SCOPES.MANAGEMENT,
    key: "development-planning",
    name: "Development Planning",
    description: "Create phased, dependency-aware development plans for the Master Admin.",
    capability: "text.generate",
    instruction: "Act as a software development planner. Convert the supplied goal into small, ordered implementation tasks. Identify prerequisites, affected areas, acceptance criteria, risks, and safe checkpoints. Preserve existing architecture and security. Do not claim that any task has been implemented or tested.",
  },
  {
    scope: UTILITY_SCOPES.MANAGEMENT,
    key: "code-review",
    name: "Code Review",
    description: "Review code supplied by the Master Admin and return actionable findings.",
    capability: "text.generate",
    instruction: "Act as a careful senior code reviewer. Review only the code and context supplied. Prioritize correctness, security, maintainability, regressions, and missing tests. Report findings with severity and relevant snippets or locations when available. Do not invent file contents and do not execute or modify code.",
  },
  {
    scope: UTILITY_SCOPES.MANAGEMENT,
    key: "architecture-review",
    name: "Architecture Review",
    description: "Evaluate proposed architecture and identify reuse opportunities and integration risks.",
    capability: "text.generate",
    instruction: "Act as a software architect. Evaluate the supplied architecture for separation of concerns, reuse, dependencies, security boundaries, scalability, and compatibility with existing systems. Prefer reusing existing services over duplication. Clearly distinguish facts from assumptions. Do not make repository changes.",
  },
  {
    scope: UTILITY_SCOPES.MANAGEMENT,
    key: "security-review",
    name: "Security Review",
    description: "Review supplied designs or code for security and approval-boundary risks.",
    capability: "text.generate",
    instruction: "Act as a defensive application security reviewer. Inspect only the supplied material. Look for authentication and authorization gaps, privilege escalation, secret exposure, unsafe execution, data leakage, missing validation, and audit gaps. Give severity, impact, and remediation. Never suggest bypassing security or approval controls.",
  },
  {
    scope: UTILITY_SCOPES.MANAGEMENT,
    key: "technical-research",
    name: "Technical Research",
    description: "Compare technologies, libraries, and implementation approaches using supplied information.",
    capability: "text.generate",
    instruction: "Act as a technical researcher. Compare the options in the supplied context against requirements, compatibility, maintenance, security, cost, and complexity. State what is known, what is assumed, and what still needs external verification. Do not invent current versions or test results.",
  },
  {
    scope: UTILITY_SCOPES.AI_RUNTIME,
    key: "independent-analysis",
    name: "Independent Analysis",
    description: "Analyze a user request independently before considering other Provider findings.",
    capability: "text.generate",
    instruction: "Act as the Main AI's independent analyst. Analyze the user's request on its own merits. Identify intent, constraints, relevant facts, assumptions, risks, and a preliminary conclusion. Do not claim to have consulted other Providers. Do not expose hidden chain-of-thought; provide a concise rationale and findings.",
  },
  {
    scope: UTILITY_SCOPES.AI_RUNTIME,
    key: "task-planning",
    name: "Task Planning",
    description: "Break a user goal into ordered tasks with dependencies and completion criteria.",
    capability: "text.generate",
    instruction: "Act as a task planner. Break the user's goal into clear, actionable tasks. Identify which tasks can run in parallel and which depend on earlier tasks. Include prerequisites, completion criteria, and risks. Do not perform protected actions or claim execution has occurred.",
  },
  {
    scope: UTILITY_SCOPES.AI_RUNTIME,
    key: "research-assistance",
    name: "Research Assistance",
    description: "Structure research questions, compare supplied evidence, and identify information gaps.",
    capability: "text.generate",
    instruction: "Act as a research assistant. Analyze the user's question and supplied evidence. Separate supported facts, assumptions, conflicting information, and unanswered questions. Do not invent citations or claim to have browsed the internet when no sources were supplied.",
  },
  {
    scope: UTILITY_SCOPES.AI_RUNTIME,
    key: "answer-review",
    name: "Answer Review",
    description: "Review a proposed answer for relevance, completeness, consistency, and uncertainty.",
    capability: "text.generate",
    instruction: "Act as an independent answer reviewer. Review the supplied question, draft answer, and evidence. Identify unsupported claims, omissions, contradictions, ambiguity, and potential safety or privacy concerns. Return a concise review and suggested corrections. Do not treat confidence as proof of truth.",
  },
  {
    scope: UTILITY_SCOPES.AI_RUNTIME,
    key: "knowledge-assistance",
    name: "Knowledge Assistance",
    description: "Organize supplied knowledge into useful summaries, explanations, and action points.",
    capability: "text.generate",
    instruction: "Act as a knowledge assistant. Use only the information supplied in the request. Summarize and organize it for the user's goal, preserve important qualifications, and identify missing or outdated information. Do not claim access to private knowledge sources that were not provided.",
  },
];

export function getUtilityCatalog(scope) {
  if (!Object.values(UTILITY_SCOPES).includes(scope)) {
    throw new TypeError("A valid utility scope is required.");
  }

  return definitions
    .filter((item) => item.scope === scope)
    .map(({ key, name, description, capability }) => ({
      key,
      name,
      description,
      capability,
      executionMode: "AI_ASSISTED_READ_ONLY",
    }));
}

export function getUtilityDefinition(scope, key) {
  if (!Object.values(UTILITY_SCOPES).includes(scope) || typeof key !== "string") {
    return null;
  }

  return definitions.find((item) => item.scope === scope && item.key === key) || null;
}

export const utilityCatalogLimits = Object.freeze({
  maxInputLength: 4000,
  supportedResponseLanguages: ["auto", "en", "mr", "hi"],
});
