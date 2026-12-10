export default function PublishedKnowledgeSearch({ runSearch, searchQuery, setSearchQuery, searchResults }) {
  return (
      <section className="rounded-2xl border border-border bg-card/90 shadow-sm p-5 shadow-sm">
        <h2 className="font-semibold text-foreground">Published knowledge search</h2>
        <p className="mt-1 text-xs text-muted-foreground">Keyword search across published chunks only. Drafts, pending reviews, rejected and archived content are excluded.</p>
        <form onSubmit={runSearch} className="mt-3 flex flex-col gap-2 sm:flex-row"><input required value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search published knowledge" className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2 text-sm" /><button className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground">Search</button></form>
        {searchResults.length > 0 && <div className="mt-4 space-y-2">{searchResults.map((item) => <article key={`${item.documentId}-${item.chunkIndex}`} className="rounded-xl border border-border p-3"><p className="text-xs font-semibold text-primary">{item.title} · v{item.versionNumber} · chunk {item.chunkIndex + 1}</p><p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{item.content}</p></article>)}</div>}
        {searchResults.length === 0 && searchQuery && <p className="mt-3 text-sm text-muted-foreground">No published matches found.</p>}
      </section>


  );
}
