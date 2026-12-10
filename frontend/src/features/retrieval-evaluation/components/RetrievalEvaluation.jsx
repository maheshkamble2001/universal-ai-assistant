export default function RetrievalEvaluation(props) {
  const { runRetrievalEvaluation, retrievalCases, setRetrievalCases, retrievalK, setRetrievalK, evaluatingRetrieval, retrievalEvaluation } = props;
  return (
      <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
        <h2 className="font-semibold text-foreground">RAG retrieval quality evaluation</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Compare retrieved Published Knowledge document IDs against a labelled test set. Metrics evaluate retrieval ranking, not answer correctness or hallucination rate. Maximum 20 queries per run.</p>
        <form onSubmit={runRetrievalEvaluation} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-foreground" htmlFor="retrieval-evaluation-cases">Evaluation cases (JSON)</label>
          <textarea id="retrieval-evaluation-cases" required rows={8} maxLength={20000} value={retrievalCases} onChange={(event) => setRetrievalCases(event.target.value)} className="w-full rounded-xl border border-border px-3 py-2 font-mono text-xs" />
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-foreground" htmlFor="retrieval-evaluation-k">Top K</label>
            <input id="retrieval-evaluation-k" type="number" min="1" max="10" value={retrievalK} onChange={(event) => setRetrievalK(event.target.value)} className="w-20 rounded-xl border border-border px-3 py-2 text-sm" />
            <button type="submit" disabled={evaluatingRetrieval} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{evaluatingRetrieval ? "Evaluating..." : "Run retrieval evaluation"}</button>
          </div>
        </form>
        {retrievalEvaluation && <div className="mt-4 space-y-3 border-t border-border/70 pt-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(retrievalEvaluation.metrics).map(([key, value]) => <div key={key} className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">{key}</p><p className="mt-1 text-lg font-semibold text-foreground">{(value * 100).toFixed(1)}%</p></div>)}
          </div>
          <p className="text-xs text-muted-foreground">{retrievalEvaluation.caseCount} queries evaluated at K={retrievalEvaluation.k}. MRR is displayed as a percentage-equivalent for easier comparison.</p>
          <div className="space-y-2">{retrievalEvaluation.results.map((item) => <article key={item.caseNumber} className="rounded-xl border border-border p-3"><p className="text-xs font-semibold text-foreground">Case {item.caseNumber} · {item.hit ? "Hit" : "Miss"}</p><p className="mt-1 text-sm text-foreground">{item.query}</p><p className="mt-1 text-xs text-muted-foreground">Relevant: {item.relevantDocumentIds.join(", ")} · Retrieved: {item.retrievedDocumentIds.join(", ") || "None"}</p></article>)}</div>
        </div>}
      </section>
  );
}
