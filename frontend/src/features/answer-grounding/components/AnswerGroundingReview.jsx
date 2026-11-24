export default function AnswerGroundingReview(props) {
  const {
    groundingQuery, setGroundingQuery, groundingAnswer, setGroundingAnswer,
    runAnswerGroundingEvaluation, evaluatingGrounding, groundingResult,
    groundingDecisionNotes, setGroundingDecisionNotes, groundingDecisionStatus,
    groundingRevisionChoices, savingGroundingDecision, recordGroundingDecision,
    reviseGroundingDecision,
  } = props;
  return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Answer grounding review</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Checks sentence-level lexical overlap against matching Published Knowledge. This is a heuristic, not proof of factual correctness; paraphrases can be flagged and incorrect claims can still overlap.</p>
        <form onSubmit={runAnswerGroundingEvaluation} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-slate-700" htmlFor="grounding-query">Knowledge query</label>
          <input id="grounding-query" required maxLength={500} value={groundingQuery} onChange={(event) => setGroundingQuery(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="e.g. SQLite database backup" />
          <label className="block text-xs font-semibold text-slate-700" htmlFor="grounding-answer">Answer to review</label>
          <textarea id="grounding-answer" required maxLength={8000} rows={5} value={groundingAnswer} onChange={(event) => setGroundingAnswer(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Paste an AI answer to compare with retrieved knowledge." />
          <button type="submit" disabled={evaluatingGrounding} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{evaluatingGrounding ? "Checking..." : "Evaluate answer grounding"}</button>
        </form>
        {groundingResult && <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Potential coverage</p><p className="mt-1 text-lg font-semibold text-slate-900">{(groundingResult.groundingCoverage * 100).toFixed(1)}%</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Needs review</p><p className="mt-1 text-lg font-semibold text-slate-900">{groundingResult.needsReviewCount}</p></div>
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Evidence chunks</p><p className="mt-1 text-lg font-semibold text-slate-900">{groundingResult.evidenceChunkCount}</p></div>
          </div>
          <p className="text-xs text-amber-800">{groundingResult.disclaimer}</p>
          <div className="rounded-lg border border-slate-200 p-3">
            <h3 className="text-xs font-semibold text-slate-800">Retrieved evidence sources</h3>
            {groundingResult.evidenceSources?.length ? (
              <ul className="mt-2 space-y-2">
                {groundingResult.evidenceSources.map((source, index) => (
                  <li key={`${source.documentId}-${source.versionNumber}-${source.chunkIndex}-${index}`} className="text-xs text-slate-700">
                    <span className="font-semibold">{source.title}</span>
                    <span className="text-slate-500"> · Document #{source.documentId} · Version {source.versionNumber ?? "—"} · Chunk {source.chunkIndex + 1}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-slate-500">No matching published evidence was retrieved for this query.</p>}
          </div>
          {groundingResult.results.map((item) => <article key={item.sentenceNumber} className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-semibold text-slate-700">Sentence {item.sentenceNumber} · {item.assessment.replaceAll("_", " ")}</p>
            <p className="mt-1 text-sm text-slate-800">{item.sentence}</p>
            <p className="mt-1 text-xs text-slate-500">Best single-chunk overlap: {(item.overlapRatio * 100).toFixed(1)}% · Matched tokens: {item.matchedTokenCount}/{item.tokenCount}</p>
            {item.evidenceMatches?.length > 0 && (
              <ul className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3">
                {item.evidenceMatches.map((match, matchIndex) => (
                  <li key={`${match.documentId ?? "unknown"}-${match.versionNumber ?? "unknown"}-${match.chunkIndex ?? "unknown"}-${matchIndex}`} className="text-xs text-slate-600">
                    {match.title} · Document #{match.documentId ?? "—"} · Version {match.versionNumber ?? "—"} · Chunk {match.chunkIndex === null ? "—" : match.chunkIndex + 1} · {(match.overlapRatio * 100).toFixed(1)}% match
                  </li>
                ))}
              </ul>
            )}
            <label className="mt-3 block text-xs font-medium text-slate-700">
              Admin review note (optional)
              <input maxLength={500} value={groundingDecisionNotes[item.sentenceNumber] || ""} onChange={(event) => setGroundingDecisionNotes((current) => ({ ...current, [item.sentenceNumber]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" placeholder="Add a short reason or correction note" />
            </label>
            {groundingDecisionStatus[item.sentenceNumber] ? (
              <div className="mt-3 rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-700">Current decision: {groundingDecisionStatus[item.sentenceNumber].decision.replaceAll("_", " ")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <select value={groundingRevisionChoices[item.sentenceNumber] || "FLAGGED"} onChange={(event) => setGroundingRevisionChoices((current) => ({ ...current, [item.sentenceNumber]: event.target.value }))} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
                    <option value="APPROVED">APPROVED</option>
                    <option value="FLAGGED">FLAGGED</option>
                    <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
                  </select>
                  <button type="button" disabled={savingGroundingDecision || groundingRevisionChoices[item.sentenceNumber] === groundingDecisionStatus[item.sentenceNumber].decision} onClick={() => reviseGroundingDecision(item.sentenceNumber, groundingRevisionChoices[item.sentenceNumber] || "FLAGGED")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50">Revise decision</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "APPROVED")} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800 disabled:opacity-50">Approve sentence</button>
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "FLAGGED")} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800 disabled:opacity-50">Flag for review</button>
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "CORRECTION_REQUESTED")} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 disabled:opacity-50">Request correction</button>
              </div>
            )}
          </article>)}
        </div>}
      </section>

  );
}
