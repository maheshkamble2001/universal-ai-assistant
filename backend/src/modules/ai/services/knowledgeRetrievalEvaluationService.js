const MAX_CASES = 20;
const MAX_QUERY_LENGTH = 500;
const MAX_RELEVANT_DOCUMENTS = 50;
const DEFAULT_K = 5;

function badRequest(message) {
  throw Object.assign(new Error(message), { statusCode: 400 });
}

function roundMetric(value) {
  return Number(value.toFixed(4));
}

export async function evaluateKnowledgeRetrieval(cases, retrieve, requestedK = DEFAULT_K) {
  if (!Array.isArray(cases) || cases.length < 1 || cases.length > MAX_CASES) {
    badRequest("Provide between 1 and 20 retrieval evaluation cases.");
  }
  if (typeof retrieve !== "function") badRequest("A retrieval function is required.");
  const k = Number.isSafeInteger(requestedK) ? Math.max(1, Math.min(requestedK, 10)) : DEFAULT_K;
  const results = [];

  for (let index = 0; index < cases.length; index += 1) {
    const item = cases[index];
    const query = typeof item?.query === "string" ? item.query.trim() : "";
    const relevant = Array.isArray(item?.relevantDocumentIds)
      ? [...new Set(item.relevantDocumentIds)]
      : [];
    if (!query || query.length > MAX_QUERY_LENGTH) {
      badRequest("Each query must contain between 1 and 500 characters.");
    }
    if (!relevant.length || relevant.length > MAX_RELEVANT_DOCUMENTS ||
        relevant.some((id) => !Number.isSafeInteger(id) || id < 1)) {
      badRequest("Each case must include 1 to 50 positive relevantDocumentIds.");
    }

    const retrieved = await retrieve(query, k);
    const rankedIds = [...new Set((Array.isArray(retrieved) ? retrieved : [])
      .map((match) => match?.documentId)
      .filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, k);
    const relevantSet = new Set(relevant);
    const relevantRanks = rankedIds
      .map((id, rank) => relevantSet.has(id) ? rank + 1 : null)
      .filter((rank) => rank !== null);
    const hits = relevantRanks.length;
    results.push({
      caseNumber: index + 1,
      query,
      relevantDocumentIds: relevant,
      retrievedDocumentIds: rankedIds,
      precisionAtK: roundMetric(hits / k),
      recallAtK: roundMetric(hits / relevantSet.size),
      reciprocalRank: relevantRanks.length ? roundMetric(1 / relevantRanks[0]) : 0,
      hit: hits > 0,
    });
  }

  const total = results.length;
  return {
    k,
    caseCount: total,
    metrics: {
      precisionAtK: roundMetric(results.reduce((sum, item) => sum + item.precisionAtK, 0) / total),
      recallAtK: roundMetric(results.reduce((sum, item) => sum + item.recallAtK, 0) / total),
      meanReciprocalRank: roundMetric(results.reduce((sum, item) => sum + item.reciprocalRank, 0) / total),
      hitRateAtK: roundMetric(results.filter((item) => item.hit).length / total),
    },
    results,
  };
}
