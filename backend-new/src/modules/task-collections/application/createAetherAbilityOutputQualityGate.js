const OUTPUT_CONTRACTS = Object.freeze({
  11: ["summary"],
  12: ["summary", "ideas"],
  13: ["problemStatement", "solutions"],
  14: ["researchQuestion", "executiveSummary", "findings"],
  15: ["decisionQuestion", "options"],
  16: ["steps"],
  17: ["overallStatus", "progressSummary"],
  18: ["draft"],
  19: ["selectedTools"],
  20: ["assessmentSummary", "maturityLevel"],
});

function invalid(message, code = "AETHER_ABILITY_OUTPUT_INVALID") {
  throw Object.assign(new TypeError(message), { code, statusCode: 502 });
}

function unwrap(output) {
  if (!output || typeof output !== "object" || Array.isArray(output)) return output;
  if (output.result && typeof output.result === "object" && !Array.isArray(output.result)) return output.result;
  if (output.plan && typeof output.plan === "object" && !Array.isArray(output.plan)) return output.plan;
  return output;
}

function hasValue(value) {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && typeof value === "object";
}

function inspect(candidate, output) {
  const payload = unwrap(output);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { status: "INVALID", reasons: ["Output must be a structured object."] };
  }
  const required = OUTPUT_CONTRACTS[candidate.id] || [];
  const missing = required.filter(key => !hasValue(payload[key]));
  if (missing.length) {
    return { status: "INVALID", reasons: missing.map(key => `Required output field '${key}' is missing or empty.`) };
  }
  if (candidate.id === 13 && (!Array.isArray(payload.solutions) || payload.solutions.length === 0)) {
    return { status: "INVALID", reasons: ["Problem-solving output must contain at least one solution."] };
  }
  if (candidate.id === 14 && (!Array.isArray(payload.findings) || payload.findings.some(item =>
    !item || !Array.isArray(item.sourceIds) || item.sourceIds.length === 0))) {
    return { status: "INVALID", reasons: ["Every research finding must cite at least one source ID."] };
  }
  if (candidate.id === 15 && (!Array.isArray(payload.options) || payload.options.length < 2)) {
    return { status: "INVALID", reasons: ["Decision output must contain at least two options."] };
  }
  if (candidate.id === 16 && (!Array.isArray(payload.steps) || payload.steps.length === 0)) {
    return { status: "INVALID", reasons: ["Goal plan must contain at least one step."] };
  }
  if (candidate.id === 19 && !Array.isArray(payload.selectedTools)) {
    return { status: "INVALID", reasons: ["Tool usage plan must contain a selectedTools array."] };
  }
  return { status: "VALID", reasons: [] };
}

export function createAetherAbilityOutputQualityGate() {
  return Object.freeze({
    evaluate({ candidate, output } = {}) {
      if (!candidate || !Number.isInteger(candidate.id) || candidate.id < 11 || candidate.id > 20) {
        invalid("A valid optional ability candidate is required.");
      }
      const assessment = inspect(candidate, output);
      const result = Object.freeze({
        abilityId: candidate.id,
        status: assessment.status,
        structuralValidity: assessment.status === "VALID" ? "VALID" : "INVALID",
        qualityScore: assessment.status === "VALID" ? 100 : 0,
        reasons: Object.freeze(assessment.reasons),
        retryRecommended: false,
        humanReviewRequired: assessment.status === "INVALID",
        outputForwardable: assessment.status === "VALID",
      });
      return result;
    },
  });
}
