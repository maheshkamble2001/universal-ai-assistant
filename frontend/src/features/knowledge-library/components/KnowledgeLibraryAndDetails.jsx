import Status from "./Status";

export default function KnowledgeLibraryAndDetails(props) {
  const { search, setSearch, filter, setFilter, statuses, loading, documents, selected, setCreating, loadDocument, canEdit, form, setForm, saveDraft, saving, reviewNote, setReviewNote, action } = props;
  return (
      <section className="grid gap-4 xl:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.7fr)]">
        <div className="rounded-2xl border border-border bg-card/90 shadow-sm p-4 shadow-sm">
          <h2 className="font-semibold text-foreground">Knowledge library</h2>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search titles..." className="mt-3 w-full rounded-xl border border-border px-3 py-2 text-sm" />
          <select value={filter} onChange={(event) => setFilter(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm">{statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select>
          {loading ? <p className="mt-4 text-sm text-muted-foreground">Loading knowledge documents...</p> : documents.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No matching documents. Add a draft to begin.</p> : <div className="mt-3 space-y-2">{documents.map((doc) => <button key={doc.id} type="button" onClick={() => { setCreating(false); loadDocument(doc.id); }} className={`w-full rounded-lg border p-3 text-left ${selected?.id === doc.id ? "border-indigo-300 bg-primary/10" : "border-border hover:bg-muted"}`}><span className="block text-sm font-semibold text-foreground">{doc.title}</span><span className="mt-2 flex flex-wrap items-center gap-2"><Status value={doc.status} /><span className="text-xs text-muted-foreground">v{doc.currentVersion} · {doc.versionCount} versions</span></span></button>)}</div>}
        </div>

        <div className="space-y-4">
          {!selected ? <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">Select a knowledge document to review its versions and lifecycle.</div> : <>
            <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-foreground">{selected.title}</h2><p className="mt-1 text-xs text-muted-foreground">Document #{selected.id} · {selected.sourceType} · Version {selected.currentVersion}</p></div><Status value={selected.status} /></div>
              {selected.sourceUrl && <p className="mt-3 break-all text-xs text-primary">Source reference: {selected.sourceUrl}</p>}{selected.sourceName && <p className="mt-2 text-xs text-muted-foreground">Imported file: {selected.sourceName}</p>}
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">{selected.versions.map((version) => <span key={version.id} className="rounded bg-muted px-2 py-1">v{version.versionNumber} · {version.contentHash.slice(0, 12)}</span>)}</div>
              {canEdit ? <form onSubmit={saveDraft} className="mt-4 space-y-3 border-t border-border/70 pt-4">
                <input required minLength={2} maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
                <select value={form.sourceType} onChange={(event) => setForm({ ...form, sourceType: event.target.value, sourceUrl: "" })} className="rounded-xl border border-border bg-card px-3 py-2 text-sm"><option value="MANUAL_TEXT">Manual text</option><option value="URL_REFERENCE">URL reference</option></select>
                {form.sourceType === "URL_REFERENCE" && <input type="url" required value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} placeholder="Source URL" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />}
                <textarea required maxLength={50000} rows={9} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
                <button disabled={saving} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground disabled:opacity-50">Save draft version</button>
              </form> : <div className="mt-4 whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm leading-6 text-foreground">{selected.content}</div>}
              {selected.status === "DRAFT" || selected.status === "REJECTED" ? <button type="button" disabled={saving} onClick={() => action("submit", {}, "Document submitted for Master Admin review.")} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Submit for review</button> : null}
              {selected.status === "PENDING_REVIEW" && <div className="mt-4 space-y-2 border-t border-border/70 pt-4"><textarea rows={2} maxLength={1000} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Review note (optional)" className="w-full rounded-xl border border-border px-3 py-2 text-sm" /><div className="flex flex-wrap gap-2"><button type="button" disabled={saving} onClick={() => action("review", { decision: "APPROVE", note: reviewNote }, "Knowledge approved. It is not published yet.")} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button><button type="button" disabled={saving} onClick={() => action("review", { decision: "REJECT", note: reviewNote }, "Knowledge rejected. It can be revised and resubmitted.")} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-rose-600 dark:text-rose-300 disabled:opacity-50">Reject</button></div></div>}
              {selected.status === "APPROVED" && <button type="button" disabled={saving} onClick={() => { if (window.confirm("Publish this approved version to the knowledge search index?")) action("publish", {}, "Approved knowledge is now published and searchable."); }} className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Publish approved version</button>}
              {selected.status === "PUBLISHED" && <button type="button" disabled={saving} onClick={() => { if (window.confirm("Archive this document and remove it from published knowledge search?")) action("archive", {}, "Document archived and excluded from knowledge search."); }} className="mt-4 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-rose-600 dark:text-rose-300 disabled:opacity-50">Archive published knowledge</button>}
            </section>
          </>}
        </div>
      </section>
  );
}
