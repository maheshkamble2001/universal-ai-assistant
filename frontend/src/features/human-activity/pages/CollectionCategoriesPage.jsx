import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";

export default function CollectionCategoriesPage() {
  const { collectionId } = useParams();
  const [collection, setCollection] = useState(null);
  const [categories, setCategories] = useState([]);
  const [taskTypesByCategory, setTaskTypesByCategory] = useState({});
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [typeDrafts, setTypeDrafts] = useState({});

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [collectionResult, categoryResult] = await Promise.all([
        apiRequest(`/task-collections/${collectionId}`),
        apiRequest(`/task-collections/${collectionId}/categories?status=ACTIVE`),
      ]);
      if (!collectionResult?.success) throw new Error(collectionResult?.message || "Unable to load collection.");
      if (!categoryResult?.success) throw new Error(categoryResult?.message || "Unable to load categories.");
      setCollection(collectionResult.data);
      setCategories(Array.isArray(categoryResult.data) ? categoryResult.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load this collection.");
    } finally {
      setLoading(false);
    }
  }, [collectionId]);

  useEffect(() => { loadPage(); }, [loadPage]);

  async function loadTaskTypes(categoryId) {
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/categories/${categoryId}/task-types?status=ACTIVE`);
      if (!result?.success) throw new Error(result?.message || "Unable to load variations.");
      setTaskTypesByCategory((current) => ({ ...current, [categoryId]: Array.isArray(result.data) ? result.data : [] }));
    } catch (requestError) {
      setError(requestError.message || "Unable to load variations.");
    }
  }

  async function toggleCategory(categoryId) {
    if (expandedCategory === categoryId) {
      setExpandedCategory(null);
      return;
    }
    setExpandedCategory(categoryId);
    if (!Object.prototype.hasOwnProperty.call(taskTypesByCategory, categoryId)) {
      await loadTaskTypes(categoryId);
    }
  }

  async function createCategory(event) {
    event.preventDefault();
    if (!categoryName.trim() || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/categories`, {
        method: "POST",
        body: { name: categoryName.trim(), description: categoryDescription.trim() },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to create category.");
      setCategoryName("");
      setCategoryDescription("");
      setNotice("Category created.");
      await loadPage();
    } catch (requestError) {
      setError(requestError.message || "Unable to create category.");
    } finally {
      setSaving(false);
    }
  }

  async function createTaskType(event, categoryId) {
    event.preventDefault();
    const name = (typeDrafts[categoryId] || "").trim();
    if (!name || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await apiRequest(`/task-collections/${collectionId}/categories/${categoryId}/task-types`, {
        method: "POST",
        body: { name },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to create variation.");
      setTypeDrafts((current) => ({ ...current, [categoryId]: "" }));
      setNotice("Variation created.");
      await loadTaskTypes(categoryId);
    } catch (requestError) {
      setError(requestError.message || "Unable to create variation.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title={collection?.name || "Collection Categories"}
        description="Manage the categories in this collection and the task variations under each category."
        actions={<Link to="/admin/human-activity" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted">← All Collections</Link>}
      />
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <form onSubmit={createCategory} className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-[1fr_1.5fr_auto] md:items-end">
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          New category
          <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required maxLength={100}
            placeholder="e.g. Planning" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          Description
          <input value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)} maxLength={1000}
            placeholder="What activities belong here?" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
        </label>
        <button type="submit" disabled={saving || !categoryName.trim()} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : "Add Category"}</button>
      </form>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-8">
          <LoadingProgress label="Loading collection categories" estimateSeconds={7} />
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No categories found in this collection.</div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Categories</h2>
            <span className="text-xs text-muted-foreground">{categories.length} categories</span>
          </div>
          {categories.map((category) => {
            const isExpanded = expandedCategory === category.id;
            const taskTypes = taskTypesByCategory[category.id] || [];
            return (
              <article key={category.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <button type="button" onClick={() => toggleCategory(category.id)} aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-muted/40">
                  <span className="min-w-0">
                    <span className="block font-semibold text-foreground">{category.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{category.description || "No description"}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{isExpanded ? "Hide variations ↑" : "View variations ↓"}</span>
                </button>
                {isExpanded && (
                  <div className="border-t border-border bg-muted/20 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-foreground">Variations / Task Types</h3>
                      <span className="text-xs text-muted-foreground">{taskTypes.length} variations</span>
                    </div>
                    {taskTypes.length > 0 ? (
                      <div className="mb-4 flex flex-wrap gap-2">
                        {taskTypes.map((type) => <span key={type.id} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground">{type.name}</span>)}
                      </div>
                    ) : <p className="mb-4 text-sm text-muted-foreground">No variations added yet.</p>}
                    <form onSubmit={(event) => createTaskType(event, category.id)} className="flex flex-col gap-2 sm:flex-row">
                      <input value={typeDrafts[category.id] || ""} onChange={(event) => setTypeDrafts((current) => ({ ...current, [category.id]: event.target.value }))}
                        required maxLength={100} placeholder="Add a variation / task type"
                        className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary" />
                      <button type="submit" disabled={saving || !(typeDrafts[category.id] || "").trim()}
                        className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary disabled:opacity-50">Add Variation</button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </AdminPageContainer>
  );
}
