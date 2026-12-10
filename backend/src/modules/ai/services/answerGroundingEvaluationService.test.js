import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAnswerGrounding } from "./answerGroundingEvaluationService.js";

test("marks answer sentences with lexical evidence overlap as potentially supported", () => {
  const result = evaluateAnswerGrounding({
    query: "SQLite backup security",
    answer: "A SQLite database backup should be created before migration. Store the backup in a restricted directory.",
    evidence: [{ documentId: 4, content: "A SQLite database backup should be created before a destructive migration. Store the backup file in a restricted directory." }],
  });
  assert.equal(result.method, "LEXICAL_OVERLAP_HEURISTIC");
  assert.equal(result.potentiallySupportedCount, 2);
  assert.equal(result.needsReviewCount, 0);
  assert.deepEqual(result.evidenceDocumentIds, [4]);
});

test("flags sentences with little lexical overlap and labels short sentences not assessed", () => {
  const result = evaluateAnswerGrounding({
    query: "SQLite backup",
    answer: "A SQLite backup is useful. Aliens control every database server.",
    evidence: [{ documentId: 1, content: "SQLite backup files belong in a restricted directory." }],
  });
  assert.equal(result.results[0].assessment, "POTENTIALLY_SUPPORTED");
  assert.equal(result.results[1].assessment, "NEEDS_REVIEW");
  assert.match(result.disclaimer, /does not establish factual correctness/);
});

test("matches each sentence to individual evidence chunks instead of combining unrelated chunks", () => {
  const result = evaluateAnswerGrounding({
    query: "system configuration",
    answer: "Alpha bravo charlie delta echo foxtrot.",
    evidence: [
      { documentId: 8, title: "First source", versionNumber: 2, chunkIndex: 0, content: "Alpha bravo unrelated words." },
      { documentId: 9, title: "Second source", versionNumber: 1, chunkIndex: 3, content: "Charlie delta unrelated words." },
    ],
  });
  assert.equal(result.results[0].assessment, "NEEDS_REVIEW");
  assert.equal(result.results[0].matchedTokenCount, 2);
  assert.equal(result.results[0].overlapRatio, 0.3333);
  assert.deepEqual(result.results[0].evidenceMatches, [
    { documentId: 8, title: "First source", versionNumber: 2, chunkIndex: 0, matchedTokenCount: 2, overlapRatio: 0.3333 },
    { documentId: 9, title: "Second source", versionNumber: 1, chunkIndex: 3, matchedTokenCount: 2, overlapRatio: 0.3333 },
  ]);
});

test("validates query, answer, and evidence bounds", () => {
  assert.throws(() => evaluateAnswerGrounding({ query: "", answer: "A valid answer.", evidence: [] }), { statusCode: 400 });
  assert.throws(() => evaluateAnswerGrounding({ query: "q", answer: "x".repeat(8001), evidence: [] }), { statusCode: 400 });
  assert.throws(() => evaluateAnswerGrounding({ query: "q", answer: "A valid answer.", evidence: Array(11).fill({ content: "x" }) }), { statusCode: 400 });
});
