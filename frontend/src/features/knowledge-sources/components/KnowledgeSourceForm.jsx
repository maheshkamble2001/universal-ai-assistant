export default function KnowledgeSourceForm(props) {
  const { creating, form, setForm, createDocument, importingFile, saving, importTextFile, pdfOcrLanguages, setPdfOcrLanguages, fileImportProgress, importingUrl, importUrlSource } = props;
  return (
    <>
      {creating && <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
        <h2 className="font-semibold text-foreground">Create knowledge draft</h2>
        <form onSubmit={createDocument} className="mt-4 space-y-3">
          <input required minLength={2} maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Document title" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
          <label className="block rounded-lg border border-dashed border-border p-3 text-sm text-foreground">
            <span className="font-semibold">Import .txt (45 KB), .docx (5 MB), .pdf (10 MB), .html/.htm (5 MB) or .md/.markdown (5 MB)</span>
            <input type="file" disabled={importingFile || saving} accept=".txt,.docx,.pdf,.html,.htm,.md,.markdown,text/plain,application/pdf,text/html,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={importTextFile} className="mt-2 block w-full text-xs disabled:opacity-50" />
            <span className="mt-3 block text-xs font-medium text-foreground">Scanned PDF OCR language</span>
            <select value={pdfOcrLanguages} onChange={(event) => setPdfOcrLanguages(event.target.value)} disabled={importingFile || saving} className="mt-1 rounded-xl border border-border bg-card px-3 py-2 text-sm disabled:opacity-50">
              <option value="eng">English</option>
              <option value="hin">Hindi</option>
              <option value="mar">Marathi</option>
              <option value="eng+hin">English + Hindi</option>
              <option value="eng+mar">English + Marathi</option>
              <option value="hin+mar">Hindi + Marathi</option>
              <option value="eng+hin+mar">English + Hindi + Marathi</option>
            </select>
            {importingFile && <div className="mt-3 rounded-lg bg-primary/10 p-3 text-xs text-primary" role="status" aria-live="polite"><p className="font-semibold">{fileImportProgress?.stage === "ocr" ? `OCR page ${fileImportProgress.pageNumber || ""} of ${fileImportProgress.totalPages || ""}` : "Reading document..."}</p><p className="mt-1">{fileImportProgress?.status ? `OCR: ${fileImportProgress.status}` : "Keep this page open while extraction runs."}</p>{Number.isFinite(fileImportProgress?.progress) && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary/10"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, fileImportProgress.progress * 100))}%` }} /></div>}</div>}
            <span className="mt-1 block text-xs text-muted-foreground">Text and scanned PDF pages are processed in your browser (PDFs: up to 100 pages; the selected OCR language is used for pages without selectable text). OCR downloads its engine and language data when needed. The original PDF is not uploaded; review the extracted text before saving a draft.</span>
          </label>
          {form.sourceName && <p className="text-xs text-muted-foreground">Imported from: {form.sourceName}</p>}
          <select value={form.sourceType} onChange={(event) => setForm({ ...form, sourceType: event.target.value, sourceUrl: "" })} className="rounded-xl border border-border bg-card px-3 py-2 text-sm"><option value="MANUAL_TEXT">Manual text</option><option value="URL_REFERENCE">URL reference + supplied excerpt</option></select>
          {form.sourceType === "URL_REFERENCE" && <>
            <input type="url" required value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} placeholder="https://source.example/documentation" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
            <button type="button" disabled={importingUrl || saving} onClick={importUrlSource} className="rounded-lg border border-primary/40 px-4 py-2 text-sm font-semibold text-primary disabled:opacity-50">{importingUrl ? "Fetching website..." : "Fetch website content"}</button>
            <p className="text-xs text-muted-foreground">Only public HTTP/HTTPS websites on standard ports. HTML/XHTML/plain text, up to 2 MB and 50,000 extracted characters. Review fetched text before saving.</p>
          </>}
          <textarea required minLength={1} maxLength={50000} rows={9} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} placeholder="Paste trusted source text or the excerpt you reviewed (maximum 50,000 characters)." className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
          <button disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : "Save draft"}</button>
        </form>
      </section>}
    </>
  );
}
