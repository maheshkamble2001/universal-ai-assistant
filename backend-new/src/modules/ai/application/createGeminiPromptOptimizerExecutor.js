import { resolveGoogleGeminiApiKey } from "../../../../../external-setups/ai-providers/google-gemini/client/createGoogleGeminiClient.js";
import { generateGoogleGeminiInteraction } from "../../../../../external-setups/ai-providers/google-gemini/client/generateGoogleGeminiInteraction.js";

const DEFAULT_OPTIMIZER_MODEL = "gemini-3.8-flash";
const DEFAULT_TIMEOUT_MS = 20_000;

/**
 * Dedicated, low-thinking Gemini executor for prompt compression.
 * It is deliberately separate from Main AI's task-model resolver so prompt
 * compaction completes before the actual task provider/model is selected.
 */
export function createGeminiPromptOptimizerExecutor({
  env = process.env,
  generateInteraction = generateGoogleGeminiInteraction,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new TypeError("timeoutMs must be a positive number.");

  return Object.freeze({
    async execute({ prompt, maxOutputTokens = 256, thinkingLevel = "low" } = {}) {
      const apiKey = resolveGoogleGeminiApiKey({ env });
      if (!apiKey) {
        throw Object.assign(new Error("Prompt optimizer credentials are not configured."), { code: "PROMPT_OPTIMIZER_PROVIDER_NOT_CONFIGURED" });
      }
      const model = String(env.GEMINI_PROMPT_OPTIMIZER_MODEL ?? "").trim()
        || DEFAULT_OPTIMIZER_MODEL;
      const controller = new AbortController();
      let timeoutHandle;
      try {
        const timeout = new Promise((_, reject) => {
          timeoutHandle = setTimeout(() => {
            controller.abort();
            reject(Object.assign(new Error("Prompt optimization timed out."), { code: "PROMPT_OPTIMIZER_TIMEOUT" }));
          }, timeoutMs);
        });
        const response = await Promise.race([
          generateInteraction({
            apiKey,
            model,
            input: prompt,
            maxOutputTokens: Math.min(800, Math.max(64, maxOutputTokens)),
            thinkingLevel: ["minimal", "low"].includes(thinkingLevel) ? thinkingLevel : "low",
            signal: controller.signal,
          }),
          timeout,
        ]);
        return {
          reply: response?.text ?? "",
          provider: "Google Gemini",
          model,
          usage: response?.usage ?? null,
        };
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    },
  });
}
