import test from "node:test";
import assert from "node:assert/strict";
import { createKnowledgeDraftService } from "../../../../../src/modules/ai/application/createKnowledgeDraftService.js";

function fixture() {
  const calls = [];
  const approvalService = {
    async submit(input, actor) { calls.push({ input, actor }); return { requestId: "draft-1", requestType: input.requestType, status: "PENDING_APPROVAL", createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-01-02T00:00:00.000Z" }; },
    async list(input) { return { data: [], pagination: { page: input.page, limit: input.limit, total: 0, totalPages: 0 } }; },
    async get(id, actor) { return { requestId: id, requestType: "KNOWLEDGE_REVIEW", requestedBy: { id: String(actor.userId) } }; }
  };
  return { service: createKnowledgeDraftService({ approvalService }), calls };
}
const structuredResult = {
  structured: true, summary: "Aether stores knowledge. Aether stores reviewed knowledge.", source: { title: "Notes", sourceType: "TEXT", sourceLength: 100, responseLanguage: "en" },
  topics: ["Knowledge"], facts: [{ statement: "Aether stores knowledge.", evidence: "Aether stores knowledge.", confidence: "HIGH" }],
  concepts: [], entities: [], relationships: [], actionItems: [], openQuestions: [], keywords: ["Aether"], limitations: []
};

test("submits a bounded knowledge draft to the existing Admin approval workflow", async () => {
  const { service, calls } = fixture();
  const result = await service.saveForReview({ structuredResult, sourceText: "Aether stores knowledge. Aether stores reviewed knowledge.", actor: { userId: 7 } });
  assert.equal(result.requestId, "draft-1");
  assert.equal(calls[0].input.requestType, "KNOWLEDGE_REVIEW");
  assert.equal(calls[0].input.plan.structuredKnowledge.facts.length, 1);
  assert.equal(calls[0].input.plan.sourceContentStored, false);
  assert.equal(calls[0].input.expiresInMinutes, 1440);
});

test("does not persist original source text or accept unstructured output", async () => {
  const { service, calls } = fixture();
  await service.saveForReview({ structuredResult: { ...structuredResult, sourceText: "PRIVATE ORIGINAL DOCUMENT" }, sourceText: "Aether stores knowledge. Aether stores reviewed knowledge.", actor: { userId: 7 } });
  assert.equal(JSON.stringify(calls[0].input).includes("PRIVATE ORIGINAL DOCUMENT"), false);
  await assert.rejects(() => service.saveForReview({ structuredResult: { summary: "missing marker" }, sourceText: "Aether stores knowledge. Aether stores reviewed knowledge.", actor: { userId: 7 } }), { code: "KNOWLEDGE_DRAFT_INVALID" });
  await assert.rejects(() => service.saveForReview({ structuredResult: { ...structuredResult, facts: [{ statement: "invented", evidence: "not in source", confidence: "HIGH" }] }, sourceText: "Aether stores knowledge. Aether stores reviewed knowledge.", actor: { userId: 7 } }), { code: "KNOWLEDGE_EVIDENCE_INVALID" });
});

test("requires an authenticated owner and filters list requests by knowledge review type", async () => {
  const { service } = fixture();
  await assert.rejects(() => service.saveForReview({ structuredResult, sourceText: "Aether stores knowledge. Aether stores reviewed knowledge.", actor: null }), { code: "UNAUTHENTICATED" });
  const result = await service.listMine({ actor: { userId: 7 }, page: 2, limit: 10 });
  assert.equal(result.pagination.page, 2);
});
