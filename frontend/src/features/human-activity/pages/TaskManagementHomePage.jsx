import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";

const DOMAINS = [
  ["ALL", "All domains"],
  ["personal", "Personal"],
  ["professional", "Professional"],
  ["it", "IT"],
];

export default function TaskManagementHomePage() {
  const [collections, setCollections] = useState([]);
  const [domain, setDomain] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/task-collections?page=1&limit=100");
      if (!result?.success) throw new Error(result?.message || "Unable to load task collections.");
      setCollections(Array.isArray(result.data) ? result.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load task collections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCollections(); }, [loadCollections]);

  const visibleCollections = useMemo(() => {
    const query = search.trim().toLowerCase();
    return collections.filter((collection) => {
      const matchesDomain = domain === "ALL" || String(collection.domain_key || "").toLowerCase() === domain;
      const matchesSearch = !query || [collection.name, collection.description, collection.primary_management_type]
        .some((value) => String(value || "").toLowerCase().includes(query));
      return matchesDomain && matchesSearch;
    });
  }, [collections, domain, search]);

  return (
    <AdminPageContainer>
      <PageHeader
        title="Task Management"
        description="Choose a task collection to create, organize and track its tasks, parent tasks and subtasks."
        actions={<Link to="/admin/human-activity" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted">Manage Collections</Link>}
      />

      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <section className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[220px_1fr]">
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          Domain
          <select value={domain} onChange={(event) => setDomain(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5">
            {DOMAINS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          Search collections
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by collection or management name" className="w-full rounded-xl border border-border bg-background px-3 py-2.5" />
        </label>
      </section>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-6"><LoadingProgress label="Loading task collections" estimateSeconds={5} /></div>
      ) : visibleCollections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <h2 className="font-semibold text-foreground">No task collections found</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create a collection first, then manage its tasks here.</p>
          <Link to="/admin/human-activity" className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Open Task Collections</Link>
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-foreground">Collections</h2>
            <span className="text-xs text-muted-foreground">{visibleCollections.length} shown</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleCollections.map((collection) => (
              <article key={collection.id} className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-xl text-primary">✓</span>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{String(collection.domain_key || "UNASSIGNED").toUpperCase()}</span>
                </div>
                <h3 className="mt-4 font-semibold text-foreground">{collection.name}</h3>
                <p className="mt-1 min-h-10 text-sm text-muted-foreground">{collection.description || "No description added."}</p>
                <p className="mt-3 text-xs text-muted-foreground">{collection.primary_management_type ? `Parent management: ${collection.primary_management_type} #${collection.primary_management_record_id}` : "Domain root collection"}</p>
                <Link to={`/admin/human-activity/collections/${collection.id}/tasks`} className="mt-5 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
                  Open Tasks
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </AdminPageContainer>
  );
}
