export default function GroundingAuditHistory(props) {
  const { groundingAuditHistory, groundingAuditPagination, loadingGroundingAudit, loadingGroundingPreview, groundingExportFilters, setGroundingExportPreview, setGroundingExportFilters, groundingAuditTypeFilter, setGroundingAuditTypeFilter, groundingAuditSearch, setGroundingAuditSearch, loadGroundingExportPreview, groundingExportPreview, exportingGroundingHistory, exportGroundingHistory, groundingLatestDecisions, filteredGroundingAuditHistory, groundingAuditSummary, loadGroundingAuditHistory } = props;
  return (
      <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">Answer grounding audit history</h2>
            <p className="mt-1 text-xs text-muted-foreground">Review recent grounding evaluation events. Original questions and answers are not stored in this history.</p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-border p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-muted-foreground">From date
              <input type="date" value={groundingExportFilters.startDate} max={groundingExportFilters.endDate || undefined} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, startDate: event.target.value })); }} className="mt-1 w-full rounded-xl border border-border px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-muted-foreground">To date
              <input type="date" value={groundingExportFilters.endDate} min={groundingExportFilters.startDate || undefined} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, endDate: event.target.value })); }} className="mt-1 w-full rounded-xl border border-border px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-muted-foreground">Evaluation audit ID
              <input type="number" min="1" step="1" value={groundingExportFilters.evaluationAuditId} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, evaluationAuditId: event.target.value })); }} placeholder="All evaluations" className="mt-1 w-full rounded-xl border border-border px-2 py-2 text-sm"/>
            </label>
            <label className="text-xs font-medium text-muted-foreground">Decision type
              <select value={groundingExportFilters.decisionType} onChange={(event) => { setGroundingExportPreview(null); setGroundingExportFilters((current) => ({ ...current, decisionType: event.target.value })); }} className="mt-1 w-full rounded-xl border border-border px-2 py-2 text-sm">
                <option value="ALL">All decisions</option>
                <option value="APPROVED">Approved</option>
                <option value="FLAGGED">Flagged</option>
                <option value="CORRECTION_REQUESTED">Correction requested</option>
              </select>
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">These filters apply to both CSV and JSON exports. Leave a field empty to include all matching records for that filter.</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => loadGroundingAuditHistory(1)} disabled={loadingGroundingAudit || exportingGroundingHistory} className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50">
              {loadingGroundingAudit ? "Loading..." : "Load audit history"}
            </button>
            <button type="button" onClick={loadGroundingExportPreview} disabled={loadingGroundingPreview || exportingGroundingHistory} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-semibold text-primary disabled:opacity-50">
              {loadingGroundingPreview ? "Preparing preview..." : "Preview export"}
            </button>
            <button type="button" onClick={() => exportGroundingHistory("csv")} disabled={!groundingExportPreview || exportingGroundingHistory} className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50">
              {exportingGroundingHistory ? "Exporting..." : "Export CSV"}
            </button>
            <button type="button" onClick={() => exportGroundingHistory("json")} disabled={!groundingExportPreview || exportingGroundingHistory} className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50">
              {exportingGroundingHistory ? "Exporting..." : "Export JSON"}
            </button>
          </div>
        </div>
          {groundingExportPreview && (
            <div className="mt-3 rounded-lg border border-primary/25 bg-primary/10/50 p-3">
              <h3 className="text-sm font-semibold text-foreground">Export preview</h3>
              <p className="mt-1 text-xs text-muted-foreground">Review the matching record counts and filters before downloading. Preview does not create an export file.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-md bg-card p-2"><p className="text-xs text-muted-foreground">Events</p><p className="text-lg font-semibold">{groundingExportPreview.eventCount}</p></div>
                <div className="rounded-md bg-card p-2"><p className="text-xs text-muted-foreground">Evaluations</p><p className="text-lg font-semibold">{groundingExportPreview.evaluationCount}</p></div>
                <div className="rounded-md bg-card p-2"><p className="text-xs text-muted-foreground">Decisions</p><p className="text-lg font-semibold">{groundingExportPreview.decisionSentenceCount}</p></div>
                <div className="rounded-md bg-card p-2"><p className="text-xs text-muted-foreground">Approved</p><p className="text-lg font-semibold">{groundingExportPreview.approvedCount}</p></div>
                <div className="rounded-md bg-card p-2"><p className="text-xs text-muted-foreground">Flagged</p><p className="text-lg font-semibold">{groundingExportPreview.flaggedCount}</p></div>
                <div className="rounded-md bg-card p-2"><p className="text-xs text-muted-foreground">Corrections</p><p className="text-lg font-semibold">{groundingExportPreview.correctionRequestedCount}</p></div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Filters: {groundingExportPreview.filters.startDate || "Any date"} to {groundingExportPreview.filters.endDate || "Any date"} · Evaluation: {groundingExportPreview.filters.evaluationAuditId || "All"} · Decision: {groundingExportPreview.filters.decisionType}</p>
              <button type="button" onClick={() => setGroundingExportPreview(null)} className="mt-2 text-xs font-semibold text-muted-foreground underline">Clear preview</button>
            </div>
          )}
        {groundingAuditHistory.length > 0 ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Evaluations</p><p className="text-lg font-semibold text-foreground">{groundingAuditSummary.evaluations}</p></div>
              <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Decisions</p><p className="text-lg font-semibold text-foreground">{groundingAuditSummary.decisionSentences}</p></div>
              <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Approved</p><p className="text-lg font-semibold text-foreground">{groundingAuditSummary.approved}</p></div>
              <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Flagged</p><p className="text-lg font-semibold text-foreground">{groundingAuditSummary.flagged}</p></div>
              <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Corrections</p><p className="text-lg font-semibold text-foreground">{groundingAuditSummary.corrections}</p></div>
            </div>
            {groundingLatestDecisions.length > 0 && (
              <div className="rounded-xl border border-border p-3">
                <h3 className="text-sm font-semibold text-foreground">Latest effective decision per sentence</h3>
                <p className="mt-1 text-xs text-muted-foreground">This view shows the current decision after applying all recorded revisions. Earlier events remain in the timeline below.</p>
                <div className="mt-2 space-y-2">
                  {groundingLatestDecisions.map((item) => (
                    <div key={item.evaluationAuditId + "-" + item.sentenceNumber} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted p-2">
                      <span className="text-xs text-foreground">Evaluation #{item.evaluationAuditId} · Sentence {item.sentenceNumber}</span>
                      <span className="text-xs font-semibold text-foreground">{item.decision.replaceAll("_", " ")} · Audit #{item.auditId}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <select value={groundingAuditTypeFilter} onChange={(event) => setGroundingAuditTypeFilter(event.target.value)} className="rounded-xl border border-border px-3 py-2 text-xs">
                <option value="ALL">All events</option>
                <option value="EVALUATIONS">Evaluations only</option>
                <option value="DECISIONS">Decisions only</option>
              </select>
              <input value={groundingAuditSearch} onChange={(event) => setGroundingAuditSearch(event.target.value)} placeholder="Search ID, admin, decision or note" className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2 text-xs" />
              <span className="self-center text-xs text-muted-foreground">{filteredGroundingAuditHistory.length} shown / {groundingAuditHistory.length} loaded</span>
            </div>
            {filteredGroundingAuditHistory.length > 0 ? (
              <div className="space-y-2">
            {filteredGroundingAuditHistory.map((item) => (
              <article key={item.id} className="rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">{item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED" ? "Evaluation" : item.action === "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED" ? "Decision revision" : "Initial sentence decision"} #{item.id} · {item.outcome}</p>
                  <p className="text-xs text-muted-foreground">{item.created_at}</p>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Admin ID: {item.actor_user_id ?? "System"}</p>
                {item.action === "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED" ? (
                  <p className="mt-1 text-xs text-muted-foreground">Method: {item.metadata?.method || "—"} · Evidence chunks: {item.metadata?.evidenceChunkCount ?? "—"} · Sentences: {item.metadata?.sentenceCount ?? "—"} · Needs review: {item.metadata?.needsReviewCount ?? "—"}</p>
                ) : item.action === "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED" ? (
                  <p className="mt-1 text-xs text-muted-foreground">Evaluation #{item.metadata?.evaluationAuditId ?? item.entity_id} · Sentence {item.metadata?.sentenceNumber ?? "—"} · Revised: {item.metadata?.previousDecision ?? "—"} → {item.metadata?.decision ?? "—"}{item.metadata?.note ? " · Note: " + item.metadata.note : ""}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Evaluation #{item.metadata?.evaluationAuditId ?? item.entity_id} · Sentence {item.metadata?.sentenceNumber ?? "—"} · Decision: {item.metadata?.decision ?? "—"}{item.metadata?.note ? " · Note: " + item.metadata.note : ""}</p>
                )}
              </article>
            ))}
              </div>
            ) : (
              <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">No audit events match the selected filters.</p>
            )}
            {groundingAuditPagination && groundingAuditPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-muted-foreground">Page {groundingAuditPagination.page} of {groundingAuditPagination.totalPages}</p>
                <div className="flex gap-2">
                  <button type="button" disabled={loadingGroundingAudit || groundingAuditPagination.page <= 1} onClick={() => loadGroundingAuditHistory(groundingAuditPagination.page - 1)} className="rounded-xl border border-border px-3 py-1.5 text-xs disabled:opacity-50">Previous</button>
                  <button type="button" disabled={loadingGroundingAudit || groundingAuditPagination.page >= groundingAuditPagination.totalPages} onClick={() => loadGroundingAuditHistory(groundingAuditPagination.page + 1)} className="rounded-xl border border-border px-3 py-1.5 text-xs disabled:opacity-50">Next</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">{loadingGroundingAudit ? "Loading audit records..." : "No grounding audit records loaded. Select Load audit history to view records."}</p>
        )}
      </section>

  );
}
