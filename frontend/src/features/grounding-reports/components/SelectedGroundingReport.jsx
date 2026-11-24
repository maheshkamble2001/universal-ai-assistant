export default function SelectedGroundingReport({ selectedGroundingReport, setSelectedGroundingReport, exportGroundingReport }) {
  return (
    <>
      {selectedGroundingReport && <section className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-slate-900">Grounding report #{selectedGroundingReport.id}</h2><p className="mt-1 text-xs text-slate-500">Schedule #{selectedGroundingReport.scheduleId} · Generated {selectedGroundingReport.createdAt}</p></div>
          <button type="button" onClick={() => setSelectedGroundingReport(null)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Close report</button></div>
        <p className="mt-3 text-xs text-slate-600">Period: {selectedGroundingReport.periodStart} to {selectedGroundingReport.periodEnd}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[["Events", selectedGroundingReport.report?.eventCount], ["Evaluations", selectedGroundingReport.report?.evaluationCount], ["Decisions", selectedGroundingReport.report?.decisionSentenceCount], ["Approved", selectedGroundingReport.report?.approvedCount], ["Flagged", selectedGroundingReport.report?.flaggedCount], ["Corrections", selectedGroundingReport.report?.correctionRequestedCount]].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-semibold text-slate-900">{Number(value || 0).toLocaleString()}</p></div>)}
        </div>
        <p className="mt-3 text-xs text-slate-500">This report contains aggregate counts only; original prompts and answers are not included.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => exportGroundingReport(selectedGroundingReport.scheduleId, selectedGroundingReport.id, "csv")} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Download CSV</button><button type="button" onClick={() => exportGroundingReport(selectedGroundingReport.scheduleId, selectedGroundingReport.id, "json")} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Download JSON</button></div>
      </section>}
    </>
  );
}
