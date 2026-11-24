export default function PublishedKnowledgeSearch({ runSearch, searchQuery, setSearchQuery, searchResults }) {
  return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Published knowledge search</h2>
        <p className="mt-1 text-xs text-slate-500">Keyword search across published chunks only. Drafts, pending reviews, rejected and archived content are excluded.</p>
        <form onSubmit={runSearch} className="mt-3 flex flex-col gap-2 sm:flex-row"><input required value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search published knowledge" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Search</button></form>
        {searchResults.length > 0 && <div className="mt-4 space-y-2">{searchResults.map((item) => <article key={`${item.documentId}-${item.chunkIndex}`} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-indigo-700">{item.title} · v{item.versionNumber} · chunk {item.chunkIndex + 1}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{item.content}</p></article>)}</div>}
        {searchResults.length === 0 && searchQuery && <p className="mt-3 text-sm text-slate-500">No published matches found.</p>}
      </section>


  );
}
