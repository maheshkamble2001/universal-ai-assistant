const OPTIONAL_ABILITIES = Object.freeze([
  { id: 11, name: "Knowledge Acquisition & Structuring", patterns: [/\b(knowledge|extract|summari[sz]e source|structure notes|organize information)\b/i], requiredInputs: ["sourceText"], phrases: ["ज्ञान संरचना", "माहिती व्यवस्थित", "सारांश तयार"] },
  { id: 12, name: "Idea Generation", patterns: [/\b(brainstorm|generate ideas|creative ideas|ideation|ideas for)\b/i], requiredInputs: [], phrases: ["कल्पना सुचव", "नवीन कल्पना", "brainstorm kar"] },
  { id: 13, name: "Problem Solving", patterns: [/\b(solve|fix|troubleshoot|root cause|problem|issue|debug)\b/i], requiredInputs: [], phrases: ["समस्या सोडव", "प्रॉब्लेम सोडव", "समस्या शोध", "bug fix kar"] },
  { id: 14, name: "Research & Investigation", patterns: [/\b(research|investigate|compare evidence|findings|study)\b/i], requiredInputs: ["sources"], phrases: ["संशोधन", "शोध घे", "माहिती तपास", "research kar"] },
  { id: 15, name: "Critical Thinking & Decision Making", patterns: [/\b(decide|decision|evaluate options|which option|trade.?off)\b/i], requiredInputs: ["options"], phrases: ["निर्णय घे", "निर्णयासाठी", "कोणता पर्याय", "nirnay ghe"] },
  { id: 16, name: "Planning & Goal Management", patterns: [/\b(plan|roadmap|milestone|goal|strategy|schedule)\b/i], requiredInputs: [], phrases: ["योजना तयार", "ध्येय पूर्ण", "roadmap tayar", "planning kar"] },
  { id: 17, name: "Progress Tracking & Adaptive Improvement", patterns: [/\b(progress|track|status update|behind schedule|blocked steps)\b/i], requiredInputs: ["plan", "progress"], phrases: ["प्रगती तपास", "प्रगती नोंद", "कामाची स्थिती", "progress check"] },
  { id: 18, name: "Communication & Expression", patterns: [/\b(email|message|letter|announcement|speech|social post|rewrite|translate)\b/i], requiredInputs: [], phrases: ["ईमेल लिह", "संदेश तयार", "पत्र लिह", "मराठीत भाषांतर", "message lih"] },
  { id: 19, name: "Tool Usage & Planning", patterns: [/\b(use tools|tool plan|automation|invoke tool|run command|execute with)\b/i], requiredInputs: ["assignedTools"], phrases: ["साधने वापर", "tool vapra", "automation chalav"] },
  { id: 20, name: "Self-Improvement & Evolution", patterns: [/\b(evolve|self.?improv|improve aether|ability assessment|capability assessment)\b/i], requiredInputs: ["evolutionObjective"], phrases: ["स्वतःमध्ये सुधारणा", "aether evolve", "aether सुधार"] },
]);

const CORE_ABILITIES = Object.freeze([
  { id: 1, name: "Task Understanding" },
  { id: 2, name: "Task Analysis" },
  { id: 3, name: "Task Decomposition" },
  { id: 4, name: "Execution Planning" },
  { id: 5, name: "Resource & Capability Resolution" },
  { id: 6, name: "Guarded Task Execution" },
  { id: 7, name: "Execution Verification & Result Evaluation" },
  { id: 8, name: "Result Delivery & Reporting" },
  { id: 9, name: "Execution History & Learning" },
  { id: 10, name: "Global Resource Ecosystem Discovery" },
]);

function hasInput(input, key) {
  const value = input?.[key];
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim().length > 0;
  return value != null && typeof value === "object" && Object.keys(value).length > 0;
}

export function createAetherAbilityRouter({ availableAbilityIds = [] } = {}) {
  if (!Array.isArray(availableAbilityIds) || availableAbilityIds.some(id => !Number.isInteger(id) || id < 1 || id > 20)) {
    throw new TypeError("availableAbilityIds must contain ability IDs from 1 to 20.");
  }
  const available = new Set(availableAbilityIds);
  return Object.freeze({
    route({ task = "", context = "", abilityInputs = {} } = {}) {
      if (typeof task !== "string" || typeof context !== "string" || !abilityInputs || typeof abilityInputs !== "object" || Array.isArray(abilityInputs)) {
        throw Object.assign(new TypeError("Ability routing input is invalid."), { code: "AETHER_ABILITY_ROUTING_INPUT_INVALID", statusCode: 400 });
      }
      const text = (task + "\n" + context).slice(0, 12000);
      const selectedDefinitions = OPTIONAL_ABILITIES.filter(ability => ability.patterns.some(pattern => pattern.test(text)) || ability.phrases.some(phrase => text.toLocaleLowerCase().includes(phrase.toLocaleLowerCase())));
      const selectedIds = new Set(selectedDefinitions.map(ability => ability.id));
      const dependencyMap = Object.freeze({
        15: Object.freeze([13]),
        17: Object.freeze([16]),
      });
      const selected = selectedDefinitions.map(ability => {
        const payload = abilityInputs[ability.id] || abilityInputs[String(ability.id)] || abilityInputs;
        const missingInputs = ability.requiredInputs.filter(key => !hasInput(payload, key));
        const connected = available.has(ability.id);
        return Object.freeze({
          id: ability.id,
          name: ability.name,
          dependsOn: Object.freeze((dependencyMap[ability.id] || []).filter(id => selectedIds.has(id))),
          dependencyMode: (dependencyMap[ability.id] || []).some(id => selectedIds.has(id)) ? "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY" : "NONE",
          status: !connected ? "NOT_CONNECTED" : missingInputs.length ? "NEEDS_INPUT" : "READY_TO_INVOKE",
          missingInputs: Object.freeze(missingInputs),
          reason: !connected
            ? "Ability is catalogued but is not connected to this task execution runtime."
            : missingInputs.length
              ? "Required structured input must be supplied before this ability can run."
              : "Task intent matches this ability and its required inputs are present.",
        });
      });
      return Object.freeze({
        version: 1,
        mode: "RULE_BASED_INTENT_ROUTING",
        coreAbilities: CORE_ABILITIES,
        selectedAbilities: Object.freeze(selected),
        dependencyPlan: Object.freeze(selected.filter(item => item.dependsOn.length).map(item => Object.freeze({
          abilityId: item.id,
          dependsOn: item.dependsOn,
          mode: item.dependencyMode,
          required: false,
        }))),
        executionOrder: Object.freeze(selected.map(item => item.id)),
        unselectedOptionalAbilityIds: Object.freeze(OPTIONAL_ABILITIES.filter(ability => !selected.some(item => item.id === ability.id)).map(ability => ability.id)),
        executionPerformed: false,
        note: "Routing selects candidate abilities only. It does not invoke an ability, grant permissions, or bypass resource and approval gates.",
      });
    },
  });
}
