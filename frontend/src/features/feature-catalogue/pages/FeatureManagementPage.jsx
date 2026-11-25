import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";
import AdminModal from "../../../components/common/AdminModal";

const initialForm = { featureKey: "", name: "", category: "General", description: "" };

export default function FeatureManagementPage() {
  const [features, setFeatures] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadFeatures = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams();
      if (search.trim()) query.set("search", search.trim());
      if (status) query.set("status", status);
      const result = await apiRequest(`/admin/features${query.size ? `?${query.toString()}` : ""}`);
      if (!result?.success) throw new Error(result?.message || "Unable to load feature catalogue.");
      setFeatures(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || "Unable to load feature catalogue.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => { loadFeatures(); }, [loadFeatures]);

  async function createFeature(event) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await apiRequest("/admin/features", { method: "POST", body: form });
      setNotice(result?.message || "Feature registered in the catalogue.");
      setForm(initialForm);
      setCreateModalOpen(false);
      await loadFeatures();
    } catch (err) {
      setError(err.message || "Unable to register feature.");
    } finally {
      setSaving(false);
    }
  }

  async function updateLifecycle(id, lifecycleStatus) {
    setError(""); setNotice("");
    try {
      const result = await apiRequest(`/admin/features/${id}/lifecycle`, { method: "PATCH", body: { lifecycleStatus } });
      setNotice(result?.message || "Feature lifecycle updated.");
      await loadFeatures();
    } catch (err) {
      setError(err.message || "Unable to update feature lifecycle.");
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Feature Catalogue" description="Register and maintain feature lifecycle metadata. Catalogue status does not activate runtime capabilities." actions={<button type="button" onClick={loadFeatures} disabled={loading} className="rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted disabled:opacity-50">Refresh</button>} />
      {error && <ErrorState message={error} onRetry={loadFeatures} />}
      {notice && <p role="status" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-300">{notice}</p>}
      <div className="flex justify-end">
        <button type="button" onClick={() => { setForm(initialForm); setCreateModalOpen(true); }} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">Register feature</button>
      </div>
      <AdminModal open={createModalOpen} title="Register a feature" description="Add metadata to the feature catalogue. This does not activate the capability." onClose={() => !saving && setCreateModalOpen(false)}
        footer={<><button type="button" onClick={() => setCreateModalOpen(false)} disabled={saving} className="rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted">Cancel</button><button type="submit" form="create-feature-form" disabled={saving} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50">{saving ? "Saving..." : "Register feature"}</button></>}>
        <form id="create-feature-form" onSubmit={createFeature} className="space-y-4">
          <p className="text-sm text-muted-foreground">New entries start in PLANNED state and do not enable runtime capabilities.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-foreground">Feature key<input required maxLength={100} pattern="[a-z0-9]+([._-][a-z0-9]+)*" value={form.featureKey} onChange={(e) => setForm({ ...form, featureKey: e.target.value })} className="mt-1 w-full rounded-lg border border-border px-3 py-2 font-normal" /></label>
            <label className="text-sm font-medium text-foreground">Display name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-lg border border-border px-3 py-2 font-normal" /></label>
            <label className="text-sm font-medium text-foreground">Category<input required minLength={2} maxLength={60} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-border px-3 py-2 font-normal" /></label>
            <label className="text-sm font-medium text-foreground">Description<input maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border border-border px-3 py-2 font-normal" /></label>
          </div>
        </form>
  
      </AdminModal>
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold">Feature catalogue</h2><p className="mt-1 text-sm text-muted-foreground">{features.length} feature(s)</p></div><div className="flex flex-col gap-2 sm:flex-row"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search features" className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /><select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="">All lifecycle states</option><option value="PLANNED">Planned</option><option value="AVAILABLE">Available</option><option value="DEPRECATED">Deprecated</option></select></div></div>
        {loading ? <LoadingState message="Loading feature catalogue..." /> : features.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No features found.</p> : <div className="overflow-x-auto"><table className="min-w-full divide-y divide-border text-left text-sm"><thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Feature</th><th className="px-5 py-3">Category</th><th className="px-5 py-3">Lifecycle</th><th className="px-5 py-3">Update</th></tr></thead><tbody className="divide-y divide-border/70">{features.map((feature) => <tr key={feature.id}><td className="px-5 py-4"><p className="font-semibold">{feature.name}</p><p className="font-mono text-xs text-muted-foreground">{feature.feature_key}</p>{feature.description && <p className="mt-1 text-xs text-muted-foreground">{feature.description}</p>}</td><td className="px-5 py-4">{feature.category}</td><td className="px-5 py-4">{feature.lifecycle_status}</td><td className="px-5 py-4"><select aria-label={`Lifecycle for ${feature.name}`} value={feature.lifecycle_status} onChange={(e) => updateLifecycle(feature.id, e.target.value)} className="rounded-lg border border-border px-2 py-1.5 text-xs"><option value="PLANNED">Planned</option><option value="AVAILABLE">Available</option><option value="DEPRECATED">Deprecated</option></select></td></tr>)}</tbody></table></div>}
      </section>
    </AdminPageContainer>
  );
}
