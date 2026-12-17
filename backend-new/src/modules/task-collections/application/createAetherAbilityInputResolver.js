const INPUT_LABELS = Object.freeze({
  sourceText: "source text or document content",
  sources: "research sources with their evidence text",
  options: "at least two decision options",
  plan: "the goal plan with its steps",
  progress: "actual progress updates for the plan steps",
  assignedTools: "tools actually assigned to this task",
  evolutionObjective: "the specific Aether improvement objective",
});

function hasInput(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim().length > 0;
  return value != null && typeof value === "object" && Object.keys(value).length > 0;
}

function payloadFor(abilityInputs, id) {
  return abilityInputs[id] || abilityInputs[String(id)] || abilityInputs;
}

export function createAetherAbilityInputResolver() {
  return Object.freeze({
    resolve({ routing, abilityInputs = {} } = {}) {
      if (!routing || !Array.isArray(routing.selectedAbilities)
        || !abilityInputs || typeof abilityInputs !== "object" || Array.isArray(abilityInputs)) {
        throw Object.assign(new TypeError("Ability input resolution requires routing and structured inputs."), {
          code: "AETHER_ABILITY_INPUT_RESOLUTION_INVALID",
          statusCode: 400,
        });
      }

      const selectedAbilities = routing.selectedAbilities.map(candidate => {
        if (candidate.status === "NOT_CONNECTED") return candidate;
        const payload = payloadFor(abilityInputs, candidate.id);
        const missingInputs = (candidate.missingInputs || []).filter(key => !hasInput(payload?.[key]));
        const status = missingInputs.length ? "NEEDS_INPUT" : "READY_TO_INVOKE";
        return Object.freeze({
          ...candidate,
          status,
          missingInputs: Object.freeze(missingInputs),
          reason: missingInputs.length
            ? "Required input is not present; no value was inferred or fabricated."
            : "All required structured inputs are present.",
        });
      });

      const clarificationItems = selectedAbilities
        .filter(item => item.status === "NEEDS_INPUT")
        .map(item => Object.freeze({
          abilityId: item.id,
          abilityName: item.name,
          missingInputs: item.missingInputs,
          requestedInformation: item.missingInputs.map(key => INPUT_LABELS[key] || key),
        }));
      const requested = [...new Set(clarificationItems.flatMap(item => item.requestedInformation))];
      return Object.freeze({
        version: 1,
        selectedAbilities: Object.freeze(selectedAbilities),
        clarificationRequired: clarificationItems.length > 0,
        clarificationItems: Object.freeze(clarificationItems),
        clarificationQuestion: requested.length
          ? `To use the selected abilities, please provide: ${requested.join("; ")}.`
          : null,
        unresolvedAbilityIds: Object.freeze(clarificationItems.map(item => item.abilityId)),
        executionAllowedAbilityIds: Object.freeze(selectedAbilities
          .filter(item => item.status === "READY_TO_INVOKE").map(item => item.id)),
        inferredInputs: Object.freeze([]),
        note: "Only explicitly supplied structured inputs are accepted. Prior ability context is not treated as a substitute for a required input.",
      });
    },
  });
}
