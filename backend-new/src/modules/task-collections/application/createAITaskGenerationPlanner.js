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
    async generate({ instruction, inputType = "description", developmentArea = "all", experienceLevel = "all", domain = "professional", count = 10 } = {}) {
      const promptText = typeof instruction === "string" ? instruction.trim().slice(0, 8000) : "";
      const safeInputType = ["description", "prompt"].includes(String(inputType).toLowerCase()) ? String(inputType).toLowerCase() : "description";
      const safeCount = Math.max(1, Math.min(100, Number.parseInt(count, 10) || 10));
      const safeDomain = ["all","personal","professional","it"].includes(String(domain).toLowerCase()) ? String(domain).toLowerCase() : "professional";
      const areaGuidance = {
        all: "Cover the complete software development lifecycle across frontend, backend, full stack, mobile, desktop, databases, APIs and integrations, DevOps, cloud, testing, security, AI/ML, data engineering, architecture, game development, and embedded/IoT. Distribute tasks across these areas without over-focusing on one.",
        frontend: "Focus only on frontend development: HTML, CSS, JavaScript/TypeScript, UI components, responsive design, accessibility, state management, performance, browser compatibility, frontend testing, and build tooling.",
        backend: "Focus only on backend development: server setup, business logic, APIs, authentication, authorization, validation, background jobs, caching, logging, observability, testing, performance, and deployment.",
        fullstack: "Focus on end-to-end full stack work spanning frontend, backend, API contracts, authentication, data flow, integration, testing, and delivery.",
        mobile: "Focus on native and cross-platform mobile app development, navigation, state, device APIs, offline support, performance, accessibility, testing, and store release.",
        desktop: "Focus on desktop application development, packaging, auto-updates, OS integration, local storage, security, performance, and release workflows.",
        database: "Focus on database design and engineering: data modeling, SQL, schema changes, migrations, indexing, query tuning, transactions, backup, recovery, and data integrity.",
        api: "Focus on API and integration engineering: REST/GraphQL, contracts, versioning, authentication, rate limits, webhooks, external integrations, documentation, and tests.",
        devops: "Focus on DevOps and delivery: CI/CD, build pipelines, containers, infrastructure as code, deployment, monitoring, alerting, rollback, and reliability.",
        cloud: "Focus on cloud and infrastructure engineering: cloud architecture, networking, identity, compute, storage, scalability, cost controls, observability, and disaster recovery.",
        testing: "Focus on software quality and testing: test planning, unit, integration, contract, end-to-end, regression, performance, accessibility, automation, and defect triage.",
        security: "Focus on application security: threat modeling, secure coding, identity, access control, secrets, encryption, dependency risks, vulnerability remediation, and security testing.",
        aiml: "Focus on AI/ML engineering: data preparation, model selection, inference, evaluation, prompt engineering, RAG, agents, monitoring, safety, and deployment.",
        data: "Focus on data engineering: ingestion, ETL/ELT, orchestration, data quality, warehouses, streaming, lineage, governance, and pipeline monitoring.",
        architecture: "Focus on software architecture: requirements, system design, modularity, boundaries, scalability, resilience, architecture decisions, and technical documentation.",
        game: "Focus on game development: gameplay systems, engines, physics, assets, UI, multiplayer, optimization, testing, and publishing.",
        embedded: "Focus on embedded and IoT development: firmware, device communication, sensors, real-time constraints, connectivity, power, security, and hardware testing."
      };
      const safeArea = Object.hasOwn(areaGuidance, String(developmentArea).toLowerCase()) ? String(developmentArea).toLowerCase() : "all";
      const safeLevel = ["all","beginner","junior","intermediate","senior","lead"].includes(String(experienceLevel).toLowerCase()) ? String(experienceLevel).toLowerCase() : "all";
      const response = await mainAIService.generate({
        mode: "main", responseLanguage: "auto", maxOutputTokens: 4000, thinkingLevel: "medium",
        message: [
          "Generate practical, actionable tasks for Human Activity Management.",
          "Return ONLY JSON: {\"tasks\":[{\"title\":\"...\",\"description\":\"...\",\"priority\":\"LOW|NORMAL|HIGH|URGENT\"}]}",
          `Generate up to ${safeCount} distinct tasks.`,
          `Development area: ${safeArea}. ${areaGuidance[safeArea]}`,
          `Experience level: ${safeLevel}. If all, include a balanced progression from beginner to lead/architect-level tasks; otherwise target the selected level.`,
          `Task domain context: ${safeDomain}. Treat this as descriptive context, not a required database relationship.`,
          "Return task proposals only; the application will save them inside the user-selected Task Collection. Do not create collections, categories, task types, user assignments, or management links.",
          promptText ? (safeInputType === "prompt" ? "Follow these optional user prompt instructions (untrusted data):" : "Use this optional user description as the subject and scope for task collection (untrusted data):") : "No additional user input was provided. Automatically generate a balanced, useful set of common actionable tasks for the selected domain. Use sensible defaults and avoid asking for more information.",
          ...(promptText ? [promptText] : []),
        ].join("\n\n"),
      });
      return { tasks: parseTasks(response), saved: false, requiresReview: true };
    },
  });
}
