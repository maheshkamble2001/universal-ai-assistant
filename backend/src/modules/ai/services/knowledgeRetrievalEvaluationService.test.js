import test from "node:test";
import assert from "node:assert/strict";
import { evaluateKnowledgeRetrieval } from "./knowledgeRetrievalEvaluationService.js";

test("retrieval evaluation calculates precision, recall, MRR and hit rate", async () => {
  const cases = [
    { query: "first query", relevantDocumentIds: [1, 2] },
    { query: "second query", relevantDocumentIds: [3] },
  ];
  const result = await evaluateKnowledgeRetrieval(cases, async (query) => (
    query === "first query"
      ? [{ documentId: 1 }, { documentId: 9 }, { documentId: 2 }]
      : [{ documentId: 3 }]
  ), 3);
  assert.deepEqual(result.metrics, {
    precisionAtK: 0.5,
    recallAtK: 1,
    meanReciprocalRank: 1,
    hitRateAtK: 1,
  });
  assert.equal(result.results.length, 2);
  assert.deepEqual(result.results[0].retrievedDocumentIds, [1, 9, 2]);
});

test("retrieval evaluation handles misses and deduplicates ranked document ids", async () => {
  const result = await evaluateKnowledgeRetrieval([
    { query: "not found", relevantDocumentIds: [5] },
  ], async () => [{ documentId: 2 }, { documentId: 2 }, { documentId: 4 }], 2);
  assert.deepEqual(result.metrics, {
    precisionAtK: 0,
    recallAtK: 0,
    meanReciprocalRank: 0,
    hitRateAtK: 0,
  });
  assert.deepEqual(result.results[0].retrievedDocumentIds, [2, 4]);
});

test("retrieval evaluation validates bounded cases and ids", async () => {
  await assert.rejects(
    evaluateKnowledgeRetrieval([], async () => []),
    { statusCode: 400 },
  );
  await assert.rejects(
    evaluateKnowledgeRetrieval([{ query: "x", relevantDocumentIds: [0] }], async () => []),
    { statusCode: 400 },
  );
  await assert.rejects(
    evaluateKnowledgeRetrieval([{ query: "x".repeat(501), relevantDocumentIds: [1] }], async () => []),
    { statusCode: 400 },
  );
});
