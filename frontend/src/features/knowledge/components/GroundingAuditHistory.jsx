export default function GroundingAuditHistory(props) {
  const { groundingAuditHistory, groundingAuditPagination, loadingGroundingAudit, groundingExportFilters, setGroundingExportPreview, setGroundingExportFilters, groundingAuditTypeFilter, setGroundingAuditTypeFilter, groundingAuditSearch, setGroundingAuditSearch, loadGroundingExportPreview, groundingExportPreview, exportingGroundingHistory, exportGroundingHistory, groundingLatestDecisions, filteredGroundingAuditHistory, groundingAuditSummary, loadGroundingAuditHistory } = props;
  return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Answer grounding audit history</h2>
            <p className="mt-1 text-xs text-slate-500">Review recent grounding evaluation events. Original questions and answers are not stored in this history.</p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-slate-600">From date
              <input type="date" value={groundingExportFilters.startDate} max={groundingExportFilters.endDate || undefined} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, startDate: event.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-slate-600">To date
              <input type="date" value={groundingExportFilters.endDate} min={groundingExportFilters.startDate || undefined} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, endDate: event.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-slate-600">Evaluation audit ID
              <input type="number" min="1" step="1" value={groundingExportFilters.evaluationAuditId} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, evaluationAuditId: event.target.value })); }} placeholder="All evaluations" className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-slate-600">Decision type
              <select value={groundingExportFilters.decisionType} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, decisionType: event.target.value })); }} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">
                <option value="ALL">All decisions</option>
                <option value="APPROVED">Approved</option>
                <option value="FLAGGED">Flagged</option>
                <option value="CORRECTION_REQUESTED">Correction requested</option>
              </select>
            </label>
            <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-4">These filters apply to both CSV and JSON exports. Leave a field empty to include all matching records for that filter.</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => loadGroundingAuditHistory(1)} disabled={loadingGroundingAudit || exportingGroundingHistory} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              {loadingGroundingAudit ? "Loading..." : "Load audit history"}
            </button>
            <button type="button" onClick={loadGroundingExportPreview} disabled={loadingGroundingPreview || exportingGroundingHistory} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50">
              {loadingGroundingPreview ? "Preparing preview..." : "Preview export"}
            </button>
            <button type="button" onClick={() => exportGroundingHistory("csv")} disabled={!groundingExportPreview || exportingGroundingHistory} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              {exportingGroundingHistory ? "Exporting..." : "Export CSV"}
            </button>
            <button type="button" onClick={() => exportGroundingHistory("json")} disabled={!groundingExportPreview || exportingGroundingHistory} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              {exportingGroundingHistory ? "Exporting..." : "Export JSON"}
            </button>
          </div>
        </div>
          {groundingExportPreview && (
            <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
              <h3 className="text-sm font-semibold text-slate-800">Export preview</h3>
              <p className="mt-1 text-xs text-slate-600">Review the matching record counts and filters before downloading. Preview does not create an export file.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Events</p><p className="text-lg font-semibold">{groundingExportPreview.eventCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Evaluations</p><p className="text-lg font-semibold">{groundingExportPreview.evaluationCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Decisions</p><p className="text-lg font-semibold">{groundingExportPreview.decisionSentenceCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Approved</p><p className="text-lg font-semibold">{groundingExportPreview.approvedCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Flagged</p><p className="text-lg font-semibold">{groundingExportPreview.flaggedCount}</p></div>
                <div className="rounded-md bg-white p-2"><p className="text-xs text-slate-500">Corrections</p><p className="text-lg font-semibold">{groundingExportPreview.correctionRequestedCount}</p></div>
              </div>
              <p className="mt-2 text-xs text-slate-600">Filters: {groundingExportPreview.filters.startDate || "Any date"} to {groundingExportPreview.filters.endDate || "Any date"} · Evaluation: {groundingExportPreview.filters.evaluationAuditId || "All"} · Decision: {groundingExportPreview.filters.decisionType}</p>
              <button type="button" onClick={() => setGroundingExportPreview(null)} className="mt-2 text-xs font-semibold text-slate-600 underline">Clear preview</button>
            </div>
          )}
        {groundingAuditHistory.length > 0 ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Evaluations</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.evaluations}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Decisions</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.decisionSentences}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Approved</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.approved}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Flagged</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.flagged}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Corrections</p><p className="text-lg font-semibold text-slate-900">{groundingAuditSummary.corrections}</p></div>
            </div>
            {groundingLatestDecisions.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3">
                <h3 className="text-sm font-semibold text-slate-800">Latest effective decision per sentence</h3>
                <p className="mt-1 text-xs text-slate-500">This view shows the current decision after applying all recorded revisions. Earlier events remain in the timeline below.</p>
                <div className="mt-2 space-y-2">
                  {groundingLatestDecisions.map((item) => (
                    <div key={item.evaluationAuditId + "-" + item.sentenceNumber} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 p-2">
                      <span className="text-xs text-slate-700">Evaluation #{item.evaluationAuditId} · Sentence {item.sentenceNumber}</span>
                      <span className="text-xs font-semibold text-slate-800">{item.decision.replaceAll("_", " ")} · Audit #{item.auditId}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <select value={groundingAuditTypeFilter} onChange={(event) => setGroundingAuditTypeFilter(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                <option value="ALL">All events</option>
                <option value="EVALUATIONS">Evaluations only</option>
                <option value="DECISIONS">Decisions only</option>
              </select>
              <input value={groundingAuditSearch} onChange={(event) => setGroundingAuditSearch(event.target.value)} placeholder="Search ID, admin, decision or note" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <span className="self-center text-xs text-slate-500">{filteredGroundingAuditHistory.length} shown / {groundingAuditHistory.length} loaded</span>
            </div>
            {filteredGroundingAuditHistory.length > 0 ? (
              <div className="space-y-2">
            {filteredGroundingAuditHistory.map((item) => (
              <article key={item.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">{item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED" ? "Evaluation" : item.action === "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED" ? "Decision revision" : "Initial sentence decision"} #{item.id} · {item.outcome}</p>
                  <p className="text-xs text-slate-500">{item.created_at}</p>
                </div>
                <p className="mt-2 text-xs text-slate-600">Admin ID: {item.actor_user_id ?? "System"}</p>
                {item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED" ? (
                  <p className="mt-1 text-xs text-slate-600">Method: {item.metadata?.method || "—"} · Evidence chunks: {item.metadata?.evidenceChunkCount ?? "—"} · Sentences: {item.metadata?.sentenceCount ?? "—"} · Needs review: {item.metadata?.needsReviewCount ?? "—"}</p>
                ) : item.action === "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED" ? (
                  <p className="mt-1 text-xs text-slate-600">Evaluation #{item.metadata?.evaluationAuditId ?? item.entity_id} · Sentence {item.metadata?.sentenceNumber ?? "—"} · Revised: {item.metadata?.previousDecision ?? "—"} → {item.metadata?.decision ?? "—"}{item.metadata?.note ? " · Note: " + item.metadata.note : ""}</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-600">Evaluation #{item.metadata?.evaluationAuditId ?? item.entity_id} · Sentence {item.metadata?.sentenceNumber ?? "—"} · Decision: {item.metadata?.decision ?? "—"}{item.metadata?.note ? " · Note: " + item.metadata.note : ""}</p>
                )}
              </article>
            ))}
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">No audit events match the selected filters.</p>
            )}
            {groundingAuditPagination && groundingAuditPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">Page {groundingAuditPagination.page} of {groundingAuditPagination.totalPages}</p>
                <div className="flex gap-2">
                  <button type="button" disabled={loadingGroundingAudit || groundingAuditPagination.page <= 1} onClick={() => loadGroundingAuditHistory(groundingAuditPagination.page - 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50">Previous</button>
                  <button type="button" disabled={loadingGroundingAudit || groundingAuditPagination.page >= groundingAuditPagination.totalPages} onClick={() => loadGroundingAuditHistory(groundingAuditPagination.page + 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50">Next</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">{loadingGroundingAudit ? "Loading audit records..." : "No grounding audit records loaded. Select Load audit history to view records."}</p>
        )}
      </section>

  );
}
