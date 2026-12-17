function validateRouting(routing) {
  if (!routing || !Array.isArray(routing.selectedAbilities)) {
    throw Object.assign(new TypeError("Ability dependency planning requires selected abilities."), {
      code: "AETHER_ABILITY_DEPENDENCY_INPUT_INVALID",
      statusCode: 400,
    });
  }
  const ids = routing.selectedAbilities.map(item => item?.id);
  if (ids.some(id => !Number.isInteger(id) || id < 1 || id > 20) || new Set(ids).size !== ids.length) {
    throw Object.assign(new TypeError("Selected ability IDs must be unique integers from 1 to 20."), {
      code: "AETHER_ABILITY_DEPENDENCY_INPUT_INVALID",
      statusCode: 400,
    });
  }
}

export function createAetherAbilityDependencyManager() {
  return Object.freeze({
    plan(routing) {
      validateRouting(routing);
      const candidates = routing.selectedAbilities;
      const byId = new Map(candidates.map(item => [item.id, item]));
      const state = new Map();
      const ordered = [];
      const visit = candidate => {
        const current = state.get(candidate.id);
        if (current === "VISITING") {
          throw Object.assign(new Error("Ability dependency cycle detected."), {
            code: "AETHER_ABILITY_DEPENDENCY_CYCLE",
            statusCode: 409,
          });
        }
        if (current === "VISITED") return;
        state.set(candidate.id, "VISITING");
        for (const dependencyId of candidate.dependsOn || []) {
          if (!Number.isInteger(dependencyId) || dependencyId < 1 || dependencyId > 20) {
            throw Object.assign(new TypeError("Ability dependency ID is invalid."), {
              code: "AETHER_ABILITY_DEPENDENCY_INVALID",
              statusCode: 400,
            });
          }
          const dependency = byId.get(dependencyId);
          if (dependency) visit(dependency);
        }
        state.set(candidate.id, "VISITED");
        ordered.push(candidate);
      };
      for (const candidate of candidates) visit(candidate);
      return Object.freeze({
        version: 1,
        orderedCandidates: Object.freeze(ordered),
        executionOrder: Object.freeze(ordered.map(item => item.id)),
        dependencies: Object.freeze(ordered.map(item => Object.freeze({
          abilityId: item.id,
          dependsOn: Object.freeze([...(item.dependsOn || [])].filter(id => byId.has(id))),
          mode: item.dependencyMode || "NONE",
          required: item.dependencyMode === "REQUIRED",
        }))),
      });
    },
    canExecute(candidate, outcomes) {
      if (!candidate || !Array.isArray(outcomes)) return false;
      if (candidate.dependencyMode !== "REQUIRED") return true;
      const completedIds = new Set(outcomes.filter(item => item.status === "COMPLETED").map(item => item.id));
      return (candidate.dependsOn || []).every(id => completedIds.has(id));
    },
  });
}
