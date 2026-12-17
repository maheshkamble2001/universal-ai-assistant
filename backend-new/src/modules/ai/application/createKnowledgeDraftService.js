const REQUEST_TYPE = "KNOWLEDGE_REVIEW";
const MAX_SERIALIZED_LENGTH = 100000;
const MAX_SOURCE_LENGTH = 60000;
function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function boundedText(value, label, max, required = false) {
  if (typeof value !== "string") {
    if (required) fail(label + " is required.", "KNOWLEDGE_DRAFT_INVALID");
    return "";
  }
  const result = value.trim();
  if (required && !result) fail(label + " is required.", "KNOWLEDGE_DRAFT_INVALID");
  if (result.length > max) fail(label + " exceeds the allowed length.", "KNOWLEDGE_DRAFT_INVALID");
  return result;
}
function boundedArray(value, label, max = 30) {
  if (!Array.isArray(value) || value.length > max) fail(label + " is invalid.", "KNOWLEDGE_DRAFT_INVALID");
  return value;
}
function normalizedEvidence(value) { return String(value || "").replace(/\\s+/g, " ").trim().toLocaleLowerCase(); }
function safeStructuredResult(value, sourceText) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.structured !== true) {
    fail("A structured Knowledge preview is required.", "KNOWLEDGE_DRAFT_INVALID");
  }
  if (typeof sourceText !== "string" || !sourceText.trim() || sourceText.length > MAX_SOURCE_LENGTH) fail("Original source text is required for evidence validation and must be at most 60,000 characters.", "KNOWLEDGE_SOURCE_INVALID", sourceText?.length > MAX_SOURCE_LENGTH ? 413 : 400);
  const source = value.source && typeof value.source === "object" ? value.source : {};
  const sourceForMatch = normalizedEvidence(sourceText);
  const validateEvidence = (evidence, label) => {
    const quote = boundedText(evidence, label, 500, true);
    if (!sourceForMatch.includes(normalizedEvidence(quote))) fail(label + " is not present in the supplied source.", "KNOWLEDGE_EVIDENCE_INVALID");
    return quote;
  };
  const result = {
    ability: "KNOWLEDGE_ACQUISITION_AND_STRUCTURING",
    structured: true,
    source: {
      title: boundedText(source.title || "", "source title", 240),
      sourceType: boundedText(source.sourceType || "TEXT", "source type", 30),
      sourceLength: Number.isSafeInteger(source.sourceLength) && source.sourceLength >= 0 ? source.sourceLength : 0,
      responseLanguage: ["auto", "en", "mr", "hi"].includes(source.responseLanguage) ? source.responseLanguage : "auto"
    },
    summary: boundedText(value.summary, "summary", 1800, true),
    topics: boundedArray(value.topics, "topics").map(item => boundedText(item, "topic", 180, true)),
    facts: boundedArray(value.facts, "facts").map(item => ({
      statement: boundedText(item?.statement, "fact statement", 500, true),
      evidence: validateEvidence(item?.evidence, "fact evidence"),
      confidence: ["HIGH", "MEDIUM", "LOW"].includes(item?.confidence) ? item.confidence : "LOW"
    })),
    concepts: boundedArray(value.concepts, "concepts").map(item => ({
      name: boundedText(item?.name, "concept name", 180, true),
      definition: boundedText(item?.definition, "concept definition", 900, true),
      evidence: validateEvidence(item?.evidence, "concept evidence")
    })),
    entities: boundedArray(value.entities, "entities").map(item => ({
      name: boundedText(item?.name, "entity name", 180, true),
      type: boundedText(item?.type, "entity type", 80, true),
      description: boundedText(item?.description || "", "entity description", 500),
      evidence: validateEvidence(item?.evidence, "entity evidence")
    })),
    relationships: boundedArray(value.relationships, "relationships").map(item => ({
      subject: boundedText(item?.subject, "relationship subject", 180, true),
      predicate: boundedText(item?.predicate, "relationship predicate", 180, true),
      object: boundedText(item?.object, "relationship object", 180, true),
      evidence: validateEvidence(item?.evidence, "relationship evidence")
    })),
    actionItems: boundedArray(value.actionItems, "action items").map(item => ({
      action: boundedText(item?.action, "action item", 500, true),
      owner: boundedText(item?.owner || "", "action owner", 120),
      dueDate: boundedText(item?.dueDate || "", "action due date", 80),
      priority: ["HIGH", "MEDIUM", "LOW"].includes(item?.priority) ? item.priority : "MEDIUM",
      evidence: validateEvidence(item?.evidence, "action evidence")
    })),
    openQuestions: boundedArray(value.openQuestions, "open questions").map(item => boundedText(item, "open question", 500, true)),
    keywords: boundedArray(value.keywords, "keywords").map(item => boundedText(item, "keyword", 80, true)),
    limitations: boundedArray(value.limitations, "limitations").map(item => boundedText(item, "limitation", 400, true))
  };
  if (JSON.stringify(result).length > MAX_SERIALIZED_LENGTH) fail("Knowledge draft is too large.", "KNOWLEDGE_DRAFT_TOO_LARGE", 413);
  return result;
}
export function createKnowledgeDraftService({ approvalService } = {}) {
  if (!approvalService || typeof approvalService.submit !== "function" || typeof approvalService.list !== "function" || typeof approvalService.get !== "function") {
    throw new TypeError("Approval service with submit, list and get methods is required.");
  }
  return Object.freeze({
    async saveForReview({ structuredResult, sourceText, actor } = {}) {
      if (!actor || !Number.isSafeInteger(Number(actor.userId)) || Number(actor.userId) < 1) {
        fail("Authentication is required.", "UNAUTHENTICATED", 401);
      }
      const result = safeStructuredResult(structuredResult, sourceText);
      const title = result.source.title || result.summary.slice(0, 100);
      const request = await approvalService.submit({
        requestType: REQUEST_TYPE,
        target: { scope: "AETHER_KNOWLEDGE", title, sourceType: result.source.sourceType },
        action: { operation: "REVIEW_KNOWLEDGE_DRAFT", title },
        plan: {
          objective: "Review extracted knowledge before it can be added to Aether's Knowledge Base.",
          structuredKnowledge: result,
          sourceContentStored: false,
          publishingRequiresSeparateAction: true
        },
        planVersion: 1,
        riskLevel: "LOW",
        requiredPermissions: ["knowledge.review"],
        expiresInMinutes: 1440
      }, actor);
      return Object.freeze({
        requestId: request.requestId,
        requestType: request.requestType,
        status: request.status,
        createdAt: request.createdAt,
        expiresAt: request.expiresAt,
        sourceContentStored: false,
        message: "Knowledge draft submitted to the Master Admin Approval Center for review."
      });
    },
    async listMine({ actor, page = 1, limit = 20, status } = {}) {
      if (!actor) fail("Authentication is required.", "UNAUTHENTICATED", 401);
      const result = await approvalService.list({ actor, requestType: REQUEST_TYPE, page, limit, status });
      return result;
    },
    async getMine({ requestId, actor } = {}) {
      if (!actor) fail("Authentication is required.", "UNAUTHENTICATED", 401);
      const request = await approvalService.get(requestId, actor);
      if (request.requestType !== REQUEST_TYPE) fail("Knowledge draft not found.", "NOT_FOUND", 404);
      return request;
    }
  });
}
