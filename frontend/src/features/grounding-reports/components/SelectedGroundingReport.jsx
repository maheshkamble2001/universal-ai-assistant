export default function SelectedGroundingReport({ selectedGroundingReport, setSelectedGroundingReport, exportGroundingReport }) {
  return (
    <>
      {selectedGroundingReport && <section className="rounded-xl border border-primary/25 bg-primary/10/30 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-foreground">Grounding report #{selectedGroundingReport.id}</h2><p className="mt-1 text-xs text-muted-foreground">Schedule #{selectedGroundingReport.scheduleId} · Generated {selectedGroundingReport.createdAt}</p></div>
          <button type="button" onClick={() => setSelectedGroundingReport(null)} className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">Close report</button></div>
        <p className="mt-3 text-xs text-muted-foreground">Period: {selectedGroundingReport.periodStart} to {selectedGroundingReport.periodEnd}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[["Events", selectedGroundingReport.report?.eventCount], ["Evaluations", selectedGroundingReport.report?.evaluationCount], ["Decisions", selectedGroundingReport.report?.decisionSentenceCount], ["Approved", selectedGroundingReport.report?.approvedCount], ["Flagged", selectedGroundingReport.report?.flaggedCount], ["Corrections", selectedGroundingReport.report?.correctionRequestedCount]].map(([label, value]) => <div key={label} className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold text-foreground">{Number(value || 0).toLocaleString()}</p></div>)}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">This report contains aggregate counts only; original prompts and answers are not included.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => exportGroundingReport(selectedGroundingReport.scheduleId, selectedGroundingReport.id, "csv")} className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">Download CSV</button><button type="button" onClick={() => exportGroundingReport(selectedGroundingReport.scheduleId, selectedGroundingReport.id, "json")} className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">Download JSON</button></div>
      </section>}
    </>
  );
}
