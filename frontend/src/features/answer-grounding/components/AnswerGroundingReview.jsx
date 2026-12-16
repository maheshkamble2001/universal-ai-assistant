export default function AnswerGroundingReview(props) {
  const {
    groundingQuery, setGroundingQuery, groundingAnswer, setGroundingAnswer,
    runAnswerGroundingEvaluation, evaluatingGrounding, groundingResult,
    groundingDecisionNotes, setGroundingDecisionNotes, groundingDecisionStatus,
    groundingRevisionChoices, savingGroundingDecision, recordGroundingDecision,
    reviseGroundingDecision,
  } = props;
  return (
      <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
        <h2 className="font-semibold text-foreground">Answer grounding review</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Checks sentence-level lexical overlap against matching Published Knowledge. This is a heuristic, not proof of factual correctness; paraphrases can be flagged and incorrect claims can still overlap.</p>
        <form onSubmit={runAnswerGroundingEvaluation} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-foreground" htmlFor="grounding-query">Knowledge query</label>
          <input id="grounding-query" required maxLength={500} value={groundingQuery} onChange={(event) => setGroundingQuery(event.target.value)} className="w-full rounded-xl border border-border px-3 py-2 text-sm" placeholder="e.g. SQLite database backup" />
          <label className="block text-xs font-semibold text-foreground" htmlFor="grounding-answer">Answer to review</label>
          <textarea id="grounding-answer" required maxLength={8000} rows={5} value={groundingAnswer} onChange={(event) => setGroundingAnswer(event.target.value)} className="w-full rounded-xl border border-border px-3 py-2 text-sm" placeholder="Paste an AI answer to compare with retrieved knowledge." />
          <button type="submit" disabled={evaluatingGrounding} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{evaluatingGrounding ? "Checking..." : "Evaluate answer grounding"}</button>
        </form>
        {groundingResult && <div className="mt-4 space-y-3 border-t border-border/70 pt-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Potential coverage</p><p className="mt-1 text-lg font-semibold text-foreground">{(groundingResult.groundingCoverage * 100).toFixed(1)}%</p></div>
            <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Needs review</p><p className="mt-1 text-lg font-semibold text-foreground">{groundingResult.needsReviewCount}</p></div>
            <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Evidence chunks</p><p className="mt-1 text-lg font-semibold text-foreground">{groundingResult.evidenceChunkCount}</p></div>
          </div>
          <p className="text-xs text-amber-700 dark:text-amber-300">{groundingResult.disclaimer}</p>
          <div className="rounded-xl border border-border p-3">
            <h3 className="text-xs font-semibold text-foreground">Retrieved evidence sources</h3>
            {groundingResult.evidenceSources?.length ? (
              <ul className="mt-2 space-y-2">
                {groundingResult.evidenceSources.map((source, index) => (
                  <li key={`${source.documentId}-${source.versionNumber}-${source.chunkIndex}-${index}`} className="text-xs text-foreground">
                    <span className="font-semibold">{source.title}</span>
                    <span className="text-muted-foreground"> · Document #{source.documentId} · Version {source.versionNumber ?? "—"} · Chunk {source.chunkIndex + 1}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-muted-foreground">No matching published evidence was retrieved for this query.</p>}
          </div>
          {groundingResult.results.map((item) => <article key={item.sentenceNumber} className="rounded-xl border border-border p-3">
            <p className="text-xs font-semibold text-foreground">Sentence {item.sentenceNumber} · {item.assessment.replaceAll("_", " ")}</p>
            <p className="mt-1 text-sm text-foreground">{item.sentence}</p>
            <p className="mt-1 text-xs text-muted-foreground">Best single-chunk overlap: {(item.overlapRatio * 100).toFixed(1)}% · Matched tokens: {item.matchedTokenCount}/{item.tokenCount}</p>
            {item.evidenceMatches?.length > 0 && (
              <ul className="mt-2 space-y-1 border-l-2 border-border pl-3">
                {item.evidenceMatches.map((match, matchIndex) => (
                  <li key={`${match.documentId ?? "unknown"}-${match.versionNumber ?? "unknown"}-${match.chunkIndex ?? "unknown"}-${matchIndex}`} className="text-xs text-muted-foreground">
                    {match.title} · Document #{match.documentId ?? "—"} · Version {match.versionNumber ?? "—"} · Chunk {match.chunkIndex === null ? "—" : match.chunkIndex + 1} · {(match.overlapRatio * 100).toFixed(1)}% match
                  </li>
                ))}
              </ul>
            )}
            <label className="mt-3 block text-xs font-medium text-foreground">
              Admin review note (optional)
              <input maxLength={500} value={groundingDecisionNotes[item.sentenceNumber] || ""} onChange={(event) => setGroundingDecisionNotes((current) => ({ ...current, [item.sentenceNumber]: event.target.value }))} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-xs" placeholder="Add a short reason or correction note" />
            </label>
            {groundingDecisionStatus[item.sentenceNumber] ? (
              <div className="mt-3 rounded-lg bg-muted p-3">
                <p className="text-xs font-semibold text-foreground">Current decision: {groundingDecisionStatus[item.sentenceNumber].decision.replaceAll("_", " ")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <select value={groundingRevisionChoices[item.sentenceNumber] || "FLAGGED"} onChange={(event) => setGroundingRevisionChoices((current) => ({ ...current, [item.sentenceNumber]: event.target.value }))} className="rounded-xl border border-border px-2 py-1.5 text-xs">
                    <option value="APPROVED">APPROVED</option>
                    <option value="FLAGGED">FLAGGED</option>
                    <option value="CORRECTION_REQUESTED">CORRECTION_REQUESTED</option>
                  </select>
                  <button type="button" disabled={savingGroundingDecision || groundingRevisionChoices[item.sentenceNumber] === groundingDecisionStatus[item.sentenceNumber].decision} onClick={() => reviseGroundingDecision(item.sentenceNumber, groundingRevisionChoices[item.sentenceNumber] || "FLAGGED")} className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-foreground disabled:opacity-50">Revise decision</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "APPROVED")} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300 disabled:opacity-50">Approve sentence</button>
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "FLAGGED")} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 disabled:opacity-50">Flag for review</button>
                <button type="button" disabled={savingGroundingDecision || !groundingResult.evaluationAuditId} onClick={() => recordGroundingDecision(item.sentenceNumber, "CORRECTION_REQUESTED")} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 disabled:opacity-50">Request correction</button>
              </div>
            )}
          </article>)}
        </div>}
      </section>

  );
}
