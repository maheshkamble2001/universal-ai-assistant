const MAX_QUERY_LENGTH = 500;
const MAX_ANSWER_LENGTH = 8000;
const MAX_SENTENCES = 40;
const MIN_SENTENCE_TOKENS = 3;
const MIN_OVERLAP_RATIO = 0.35;

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "what", "when", "where",
  "which", "who", "how", "why", "are", "was", "were", "will", "can", "could",
  "would", "should", "have", "has", "had", "you", "your", "a", "an", "is", "to",
  "of", "in", "on", "it", "as", "be", "by", "or", "at", "करा", "आहे", "आहेत",
  "काय", "कसे", "कशी", "आणि", "म्हणजे", "माझे", "मला",
]);

function badRequest(message) {
  throw Object.assign(new Error(message), { statusCode: 400 });
}

function tokens(value) {
  return [...new Set((value.toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])
    .filter((token) => !STOP_WORDS.has(token)))];
}

function splitSentences(answer) {
  return answer
    .split(/(?<=[.!?।])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .slice(0, MAX_SENTENCES);
}

/**
 * Deterministic lexical-overlap heuristic. This is not an LLM fact checker and
 * must never be presented as proof that a claim is true or false.
 */
export function evaluateAnswerGrounding({ query, answer, evidence }) {
  if (typeof query !== "string" || !query.trim() || query.length > MAX_QUERY_LENGTH) {
    badRequest("Query must contain between 1 and 500 characters.");
  }
  if (typeof answer !== "string" || !answer.trim() || answer.length > MAX_ANSWER_LENGTH) {
    badRequest("Answer must contain between 1 and 8000 characters.");
  }
  if (!Array.isArray(evidence) || evidence.length > 10 ||
      evidence.some((item) => typeof item?.content !== "string")) {
    badRequest("Evidence must be an array of up to 10 retrieved knowledge chunks.");
  }

  const evidenceTokenSets = evidence.map((item) => ({
    item,
    tokenSet: new Set(tokens(item.content)),
  }));
  const sentences = splitSentences(answer);
  if (!sentences.length) badRequest("Answer must contain at least one sentence.");

  const results = sentences.map((sentence, index) => {
    const sentenceTokens = tokens(sentence);
    const chunkMatches = evidenceTokenSets.map(({ item, tokenSet }) => {
      const matchedTokenCount = sentenceTokens.filter((token) => tokenSet.has(token)).length;
      const overlapRatio = sentenceTokens.length ? matchedTokenCount / sentenceTokens.length : 0;
      return {
        documentId: Number.isSafeInteger(item.documentId) ? item.documentId : null,
        title: typeof item.title === "string" ? item.title.slice(0, 160) : "Knowledge document",
        versionNumber: Number.isSafeInteger(item.versionNumber) ? item.versionNumber : null,
        chunkIndex: Number.isSafeInteger(item.chunkIndex) ? item.chunkIndex : null,
        matchedTokenCount,
        overlapRatio: Number(overlapRatio.toFixed(4)),
      };
    }).filter((match) => match.matchedTokenCount > 0)
      .sort((a, b) => b.overlapRatio - a.overlapRatio || b.matchedTokenCount - a.matchedTokenCount)
      .slice(0, 3);

    const bestMatch = chunkMatches[0] || null;
    const matchedTokenCount = bestMatch?.matchedTokenCount || 0;
    const overlapRatio = bestMatch?.overlapRatio || 0;
    const eligible = sentenceTokens.length >= MIN_SENTENCE_TOKENS;
    const supported = eligible && overlapRatio >= MIN_OVERLAP_RATIO;
    return {
      sentenceNumber: index + 1,
      sentence,
      tokenCount: sentenceTokens.length,
      matchedTokenCount,
      overlapRatio,
      assessment: eligible ? (supported ? "POTENTIALLY_SUPPORTED" : "NEEDS_REVIEW") : "NOT_ASSESSED",
      evidenceMatches: chunkMatches,
    };
  });

  const assessed = results.filter((item) => item.assessment !== "NOT_ASSESSED");
  const supportedCount = results.filter((item) => item.assessment === "POTENTIALLY_SUPPORTED").length;
  const reviewCount = results.filter((item) => item.assessment === "NEEDS_REVIEW").length;
  return {
    method: "LEXICAL_OVERLAP_HEURISTIC",
    disclaimer: "Heuristic only: lexical overlap does not establish factual correctness. Review every flagged sentence; low overlap may be a valid paraphrase, and high overlap may still be incorrect.",
    sentenceCount: results.length,
    assessedSentenceCount: assessed.length,
    potentiallySupportedCount: supportedCount,
    needsReviewCount: reviewCount,
    groundingCoverage: assessed.length ? Number((supportedCount / assessed.length).toFixed(4)) : 0,
    evidenceChunkCount: evidence.length,
    evidenceDocumentIds: [...new Set(evidence.map((item) => item.documentId).filter(Number.isSafeInteger))],
    evidenceSources: evidence
      .filter((item) => Number.isSafeInteger(item.documentId) && Number.isSafeInteger(item.chunkIndex))
      .map((item) => ({
        documentId: item.documentId,
        title: typeof item.title === "string" ? item.title.slice(0, 160) : "Knowledge document",
        versionNumber: Number.isSafeInteger(item.versionNumber) ? item.versionNumber : null,
        chunkIndex: item.chunkIndex,
      })),
    results,
  };
}

export const answerGroundingLimits = {
  maxQueryLength: MAX_QUERY_LENGTH,
  maxAnswerLength: MAX_ANSWER_LENGTH,
  maxSentences: MAX_SENTENCES,
  minOverlapRatio: MIN_OVERLAP_RATIO,
};
