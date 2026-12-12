import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function Metric({ label, value }) {
  return <article className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</p></article>;
}

function DetailBlock({ title, value }) {
  return <section className="min-w-0 rounded-xl border border-border bg-background p-4"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{title}</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words font-sans text-sm leading-6 text-foreground">{value || "No response was recorded for this interaction."}</pre></section>;
}

export default function AIActivityManagementPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [userId, setUserId] = useState("");
  const [limit, setLimit] = useState("100");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ limit });
      if (search.trim()) query.set("search", search.trim());
      if (userId.trim()) query.set("userId", userId.trim());
      const result = await apiRequest(`/ai/admin/activity?${query.toString()}`);
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load AI activity.");
      setItems(Array.isArray(result.data.items) ? result.data.items : []);
      setTotal(Number(result.data.total) || 0);
    } catch (err) {
      setError(err.message || "Unable to load AI activity.");
    } finally {
      setLoading(false);
    }
  }, [limit, search, userId]);

  useEffect(() => { load(); }, [load]);

  return (
    <AdminPageContainer>
      <PageHeader title="AI Activity Management" description="Master Admin view of stored AI prompts, responses, user details and provider/model information." actions={<button type="button" onClick={load} disabled={loading} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">Refresh</button>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Interactions returned" value={items.length} />
        <Metric label="Matching interactions" value={total} />
        <Metric label="Users represented" value={new Set(items.map((item) => item.user?.id)).size} />
      </div>
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_150px_auto] md:items-end">
          <label className="text-xs font-semibold text-muted-foreground">Search user, prompt, response, provider or model<input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") load(); }} placeholder="Search AI activity..." className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary" /></label>
          <label className="text-xs font-semibold text-muted-foreground">User ID<input value={userId} onChange={(event) => setUserId(event.target.value.replace(/[^0-9]/g, ""))} placeholder="All users" inputMode="numeric" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary" /></label>
          <label className="text-xs font-semibold text-muted-foreground">Maximum records<select value={limit} onChange={(event) => setLimit(event.target.value)} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"><option value="50">50</option><option value="100">100</option><option value="250">250</option></select></label>
          <button type="button" onClick={load} disabled={loading} className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Apply filters</button>
        </div>
      </section>
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? <LoadingState message="Loading stored AI interactions..." /> : items.length === 0 ? <section className="rounded-2xl border border-border bg-card p-10 text-center"><h2 className="font-semibold text-foreground">No AI interactions found</h2><p className="mt-1 text-sm text-muted-foreground">Stored chat messages will appear here when available.</p></section> : (
        <section className="space-y-3">
          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <button type="button" onClick={() => setExpandedId((current) => current === item.id ? null : item.id)} aria-expanded={expandedId === item.id} className="flex w-full flex-col gap-3 p-4 text-left transition hover:bg-muted/40 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-foreground">{item.user?.name || "Unknown User"}</span><span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">User #{item.user?.id ?? "—"}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${item.status === "SUCCESS" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>{item.status === "SUCCESS" ? "Response stored" : "No response recorded"}</span></div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{item.user?.email || "Email unavailable"} · {item.user?.role || "Unknown role"} · {item.conversationTitle || "New Chat"}</p>
                  <p className="mt-2 line-clamp-2 whitespace-pre-wrap break-words text-sm text-foreground">{item.input}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground md:justify-end"><span>{item.provider || "Provider unknown"} / {item.model || "Model unknown"}</span><span>{item.requestedAt ? new Date(item.requestedAt).toLocaleString() : "Time unavailable"}</span><span aria-hidden="true">{expandedId === item.id ? "⌃" : "⌄"}</span></div>
              </button>
              {expandedId === item.id && <div className="space-y-3 border-t border-border p-4">
                <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4"><span>Conversation: #{item.conversationId}</span><span>Input type: {item.inputType}</span><span>Requested: {item.requestedAt ? new Date(item.requestedAt).toLocaleString() : "—"}</span><span>Responded: {item.respondedAt ? new Date(item.respondedAt).toLocaleString() : "—"}</span></div>
                <div className="grid gap-3 lg:grid-cols-2"><DetailBlock title="Original user input (secrets masked)" value={item.input} /><DetailBlock title="AI output (secrets masked)" value={item.output} /></div>
                <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">User #{item.user?.id} · {item.user?.name} · {item.user?.email} · {item.user?.role} · Account {item.user?.isActive ? "Active" : "Inactive"}</div>
              </div>}
            </article>
          ))}
        </section>
      )}
      <p className="text-xs leading-5 text-muted-foreground">This view reads existing conversation/message history. It does not reconstruct requests that were never saved to a conversation, failed requests without a stored assistant message, or token/cost telemetry. API keys, bearer tokens and password-like values are masked in displayed content.</p>
    </AdminPageContainer>
  );
}
