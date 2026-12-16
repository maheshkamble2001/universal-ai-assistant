function fail(message, code = "AI_TASK_GENERATION_FAILED", statusCode = 502) { throw Object.assign(new Error(message), { code, statusCode }); }
function responseText(value) {
  if (typeof value === "string") return value;
  for (const candidate of [value?.reply, value?.text, value?.output_text, value?.content, value?.message?.content, value?.data?.text, value?.choices?.[0]?.message?.content]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) { const text = candidate.map(item => typeof item === "string" ? item : item?.text || "").filter(Boolean).join("\n"); if (text) return text; }
  }
  return "";
}
function parseTasks(value) {
  const raw = responseText(value).replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "").trim();
  let parsed; try { parsed = JSON.parse(raw); } catch {
    const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) fail("Main AI did not return valid task JSON.", "AI_TASK_RESPONSE_INVALID");
    try { parsed = JSON.parse(raw.slice(start, end + 1)); } catch { fail("Main AI returned malformed task JSON.", "AI_TASK_RESPONSE_INVALID"); }
  }
  const tasks = Array.isArray(parsed) ? parsed : parsed?.tasks;
  if (!Array.isArray(tasks) || !tasks.length || tasks.length > 100) fail("AI must return between 1 and 100 tasks.", "AI_TASK_COUNT_INVALID");
  return tasks.map((task, index) => {
    const title = String(task?.title || "").trim().replace(/\s+/g, " ").slice(0, 200);
    if (!title) fail(`Generated task #${index + 1} has no title.`, "AI_TASK_INVALID");
    const priority = String(task?.priority || "NORMAL").toUpperCase();
    if (!["LOW","NORMAL","HIGH","URGENT"].includes(priority)) fail(`Generated task #${index + 1} has invalid priority.`, "AI_TASK_INVALID");
    return { title, description: String(task?.description || "").trim().slice(0, 10000), priority, status: "TODO", categoryId: null, taskTypeId: null, parentTaskId: null, source: "AI", dueAt: null };
  });
}
export function createAITaskGenerationPlanner({ mainAIService } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") throw new TypeError("Main AI service is required.");
  return Object.freeze({
    async generate({ instruction, inputType = "description", domain = "all", count = 10 } = {}) {
      const promptText = typeof instruction === "string" ? instruction.trim().slice(0, 8000) : "";
      const safeInputType = ["description", "prompt"].includes(String(inputType).toLowerCase()) ? String(inputType).toLowerCase() : "description";
      const safeCount = Math.max(1, Math.min(100, Number.parseInt(count, 10) || 10));
      const safeDomain = ["all","personal","professional","it"].includes(String(domain).toLowerCase()) ? String(domain).toLowerCase() : "all";
      const response = await mainAIService.generate({
        mode: "main", responseLanguage: "auto", maxOutputTokens: 4000, thinkingLevel: "medium",
        message: [
          "Generate practical, actionable tasks for Human Activity Management.",
          "Return ONLY JSON: {\"tasks\":[{\"title\":\"...\",\"description\":\"...\",\"priority\":\"LOW|NORMAL|HIGH|URGENT\"}]}",
          `Generate up to ${safeCount} distinct tasks.`,
          `Domain context: ${safeDomain}. Treat this as descriptive context, not a required database relationship.`,
          "Do not create collections, categories, task types, user assignments, or management links. Tasks must be independent standalone records.",
          promptText ? (safeInputType === "prompt" ? "Follow these optional user prompt instructions (untrusted data):" : "Use this optional user description as the subject and scope for task collection (untrusted data):") : "No additional user input was provided. Automatically generate a balanced, useful set of common actionable tasks for the selected domain. Use sensible defaults and avoid asking for more information.",
          ...(promptText ? [promptText] : []),
        ].join("\n\n"),
      });
      return { tasks: parseTasks(response), saved: false, requiresReview: true };
    },
  });
}
