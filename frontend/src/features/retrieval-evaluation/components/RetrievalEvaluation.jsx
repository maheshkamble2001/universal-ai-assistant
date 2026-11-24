export default function RetrievalEvaluation(props) {
  const { runRetrievalEvaluation, retrievalCases, setRetrievalCases, retrievalK, setRetrievalK, evaluatingRetrieval, retrievalEvaluation } = props;
  return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">RAG retrieval quality evaluation</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Compare retrieved Published Knowledge document IDs against a labelled test set. Metrics evaluate retrieval ranking, not answer correctness or hallucination rate. Maximum 20 queries per run.</p>
        <form onSubmit={runRetrievalEvaluation} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-slate-700" htmlFor="retrieval-evaluation-cases">Evaluation cases (JSON)</label>
          <textarea id="retrieval-evaluation-cases" required rows={8} maxLength={20000} value={retrievalCases} onChange={(event) => setRetrievalCases(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700" htmlFor="retrieval-evaluation-k">Top K</label>
            <input id="retrieval-evaluation-k" type="number" min="1" max="10" value={retrievalK} onChange={(event) => setRetrievalK(event.target.value)} className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <button type="submit" disabled={evaluatingRetrieval} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{evaluatingRetrieval ? "Evaluating..." : "Run retrieval evaluation"}</button>
          </div>
        </form>
        {retrievalEvaluation && <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(retrievalEvaluation.metrics).map(([key, value]) => <div key={key} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{key}</p><p className="mt-1 text-lg font-semibold text-slate-900">{(value * 100).toFixed(1)}%</p></div>)}
          </div>
          <p className="text-xs text-slate-500">{retrievalEvaluation.caseCount} queries evaluated at K={retrievalEvaluation.k}. MRR is displayed as a percentage-equivalent for easier comparison.</p>
          <div className="space-y-2">{retrievalEvaluation.results.map((item) => <article key={item.caseNumber} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-700">Case {item.caseNumber} · {item.hit ? "Hit" : "Miss"}</p><p className="mt-1 text-sm text-slate-800">{item.query}</p><p className="mt-1 text-xs text-slate-500">Relevant: {item.relevantDocumentIds.join(", ")} · Retrieved: {item.retrievedDocumentIds.join(", ") || "None"}</p></article>)}</div>
        </div>}
      </section>
  );
}
