const ABILITY_METHODS = Object.freeze({
  11: "structure",
  12: "generateIdeas",
  13: "solveProblem",
  14: "investigate",
  15: "evaluateDecision",
  16: "createPlan",
  17: "assessProgress",
  18: "compose",
  19: "plan",
  20: "assess",
});

function plainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function buildInput(id, payload, task, context, responseLanguage, requestId, onProgress) {
  const common = { ...payload, responseLanguage, requestId, onProgress };
  switch (id) {
    case 11: return { ...common, sourceText: payload.sourceText };
    case 12: return { ...common, prompt: payload.prompt || task, context: payload.context || context };
    case 13: return { ...common, problem: payload.problem || task, context: payload.context || context };
    case 14: return { ...common, question: payload.question || task, sources: payload.sources };
    case 15: return { ...common, question: payload.question || task, context: payload.context || context };
    case 16: return { ...common, goal: payload.goal || task, context: payload.context || context };
    case 17: return common;
    case 18: return { ...common, purpose: payload.purpose || task, context: payload.context || context };
    case 19: return { ...common, task: payload.task || task, tools: payload.tools || payload.assignedTools, constraints: payload.constraints || context };
    case 20: return { ...common, objective: payload.objective || payload.evolutionObjective || task, constraints: payload.constraints || context };
    default: return common;
  }
}

export function createAetherOptionalAbilityExecutor({ abilities = {} } = {}) {
  const normalized = new Map();
  for (const [rawId, service] of Object.entries(abilities)) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 11 || id > 20) throw new TypeError("Optional ability IDs must be between 11 and 20.");
    if (!service || typeof service[ABILITY_METHODS[id]] !== "function") {
      throw new TypeError(`Ability ${id} does not implement ${ABILITY_METHODS[id]}().`);
    }
    normalized.set(id, service);
  }
  return Object.freeze({
    availableAbilityIds: Object.freeze([...normalized.keys()]),
    async execute({ routing, abilityInputs = {}, task, context = "", responseLanguage = "auto", requestId = null, onProgress = null } = {}) {
      if (!routing || !Array.isArray(routing.selectedAbilities) || typeof task !== "string") {
        throw Object.assign(new TypeError("Ability execution routing and task are required."), { code: "AETHER_OPTIONAL_ABILITY_INPUT_INVALID", statusCode: 400 });
      }
      const supplied = plainObject(abilityInputs);
      const results = [];
      for (const candidate of routing.selectedAbilities) {
        if (candidate.status !== "READY_TO_INVOKE") {
          results.push(Object.freeze({ id: candidate.id, name: candidate.name, status: candidate.status, missingInputs: candidate.missingInputs || [] }));
          continue;
        }
        const service = normalized.get(candidate.id);
        const method = ABILITY_METHODS[candidate.id];
        if (!service || typeof service[method] !== "function") {
          results.push(Object.freeze({ id: candidate.id, name: candidate.name, status: "NOT_CONNECTED", errorCode: "ABILITY_SERVICE_UNAVAILABLE" }));
          continue;
        }
        const payload = plainObject(supplied[candidate.id] || supplied[String(candidate.id)] || supplied);
        try {
          const result = await service[method](buildInput(candidate.id, payload, task, context, responseLanguage, requestId, onProgress));
          results.push(Object.freeze({ id: candidate.id, name: candidate.name, status: "COMPLETED", result }));
        } catch (error) {
          results.push(Object.freeze({
            id: candidate.id,
            name: candidate.name,
            status: "FAILED",
            errorCode: error?.code || "OPTIONAL_ABILITY_FAILED",
            message: String(error?.message || "Ability execution failed.").slice(0, 500),
          }));
        }
      }
      return Object.freeze({
        selected: results.length,
        completed: results.filter(item => item.status === "COMPLETED").length,
        failed: results.filter(item => item.status === "FAILED").length,
        results: Object.freeze(results),
        externalActionsPerformed: false,
        persisted: false,
      });
    },
  });
}
