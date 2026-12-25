const DEFAULT_OUTPUT_BUDGETS = Object.freeze({ general: 8000, reasoning: 16000, research: 24000, coding: 24000, largeCode: 32000 });
export const MAX_CHAT_MESSAGE_CHARS = 120_000;
const MIN_OUTPUT_TOKENS = 64;

function classifyOutput(prompt = "", documents = []) {
  const text = String(prompt).toLowerCase();
  if (/\b(full|complete|entire|large|multi[- ]file|web app|application|project|codebase)\b/.test(text) || documents.some((item) => ["developer_project", "developer_file"].includes(item?.inputType))) return "largeCode";
  if (/\b(code|coding|program|debug|refactor|implement|build|create app|javascript|typescript|python|sql)\b/.test(text) || ["कोड", "प्रोग्राम", "बग", "दुरुस्त", "अंमलबजावणी", "तयार कर", "वेब अॅप"].some((term) => text.includes(term))) return "coding";
  if (/\b(research|investigate|comprehensive|in depth|detailed analysis|document|report|summari[sz]e)\b/.test(text) || ["संशोधन", "सविस्तर अहवाल", "सखोल विश्लेषण", "दस्तऐवज", "सारांश"].some((term) => text.includes(term))) return "research";
  if (/\b(analy[sz]e|reason|compare|evaluate|architecture|plan|strategy|explain|step by step)\b/.test(text) || ["विश्लेषण", "तुलना", "मूल्यमापन", "आर्किटेक्चर", "योजना", "समजावून", "स्पष्टीकरण"].some((term) => text.includes(term))) return "reasoning";
  return "general";
}

export function resolveOutputTokenBudget({ prompt = "", documents = [], requestedMaxOutputTokens, modelMaxOutputTokens = 4000 } = {}) {
  const modelLimit = Number.isInteger(modelMaxOutputTokens) && modelMaxOutputTokens >= MIN_OUTPUT_TOKENS ? modelMaxOutputTokens : 4000;
  const taskClass = classifyOutput(prompt, documents);
  const proposed = requestedMaxOutputTokens == null ? Math.min(DEFAULT_OUTPUT_BUDGETS[taskClass], modelLimit) : requestedMaxOutputTokens;
  if (!Number.isInteger(proposed) || proposed < MIN_OUTPUT_TOKENS) {
    const error = new Error("maxOutputTokens must be an integer of at least 64.");
    error.code = "AI_INVALID_TOKEN_BUDGET";
    error.statusCode = 400;
    throw error;
  }
  if (proposed > modelLimit) {
    const error = new Error(`Requested output token budget exceeds this model's maximum of ${modelLimit} tokens.`);
    error.code = "AI_TOKEN_BUDGET_EXCEEDS_MODEL_LIMIT";
    error.statusCode = 400;
    throw error;
  }
  return Object.freeze({ taskClass, allocatedTokens: proposed, modelMaxOutputTokens: modelLimit });
}

export function estimateInputTokensFromText(text = "") {
  return Math.ceil(String(text).length / 4);
}
