import { useCallback, useEffect, useState } from "react";
import { apiRequest, buildQueryString } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import DataTable from "../../../components/common/DataTable";
import TablePagination from "../../../components/common/TablePagination";
import StatusBadge from "../../../components/common/StatusBadge";

export default function AIProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    providerType: "external",
    baseUrl: "",
    defaultModel: "",
    apiKey: "",
  });

  const [editingProvider, setEditingProvider] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    baseUrl: "",
    defaultModel: "",
    apiKey: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  function handleEditChange(event) {
    const { name, value } = event.target;

    setEditForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function startEditing(provider) {
    setShowForm(false);
    setEditingProvider(provider);

    setEditForm({
      name: provider.name || "",
      baseUrl: provider.base_url || "",
      defaultModel: provider.default_model || "",
      apiKey: "",
    });

    setNotice(null);
  }

  function cancelEditing() {
    setEditingProvider(null);
    setEditForm({
      name: "",
      baseUrl: "",
      defaultModel: "",
      apiKey: "",
    });
  }

  async function handleUpdateProvider(event) {
    event.preventDefault();
    setSavingEdit(true);
    setNotice(null);

    try {
      const result = await apiRequest(
        `/admin/ai-providers/${editingProvider.id}`,
        {
          method: "PUT",
          body: {
            name: editForm.name.trim(),
            baseUrl: editForm.baseUrl.trim(),
            defaultModel: editForm.defaultModel.trim(),
            apiKey: editForm.apiKey,
          },
        },
      );

      if (!result?.success) {
        throw new Error(result?.message || "Unable to update provider.");
      }

      setNotice({
        type: "success",
        message: result.message || "AI provider updated successfully.",
      });

      cancelEditing();
      refresh();
    } catch (error) {
      setNotice({
        type: "error",
        message: error.message || "Unable to update provider.",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleCreateProvider(event) {
    event.preventDefault();
    setNotice(null);

    if (form.providerType === "external" && !form.apiKey.trim()) {
      setNotice({
        type: "error",
        message: "API key is required for external providers.",
      });
      return;
    }

    setSaving(true);

    try {
      const result = await apiRequest("/admin/ai-providers", {
        method: "POST",
        body: {
          name: form.name.trim(),
          providerType: form.providerType,
          baseUrl: form.baseUrl.trim(),
          defaultModel: form.defaultModel.trim(),
          apiKey: form.apiKey,
        },
      });

      if (!result?.success) {
        throw new Error(result?.message || "Unable to create provider.");
      }

      setNotice({
        type: "success",
        message: result.message || "AI provider created successfully.",
      });

      setForm({
        name: "",
        providerType: "external",
        baseUrl: "",
        defaultModel: "",
        apiKey: "",
      });

      setShowForm(false);
      setPage(1);
      refresh();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to create provider.",
      });
    } finally {
      setSaving(false);
    }
  }

  const loadProviders = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");

      try {
        const query = buildQueryString({
          page,
          limit: pageSize,
        });

        const result = await apiRequest(`/admin/ai-providers${query}`, {
          signal,
        });

        if (!result?.success || !Array.isArray(result.data)) {
          throw new Error(result?.message || "Unable to load AI providers.");
        }

        setProviders(result.data);
        setPagination(result.pagination ?? null);
      } catch (err) {
        if (err.name === "AbortError") return;

        setProviders([]);
        setPagination(null);
        setError(err.message || "Unable to load AI providers.");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [page, pageSize],
  );

  useEffect(() => {
    const controller = new AbortController();

    loadProviders(controller.signal);

    return () => controller.abort();
  }, [loadProviders, refreshKey]);

  const refresh = () => {
    setRefreshKey((current) => current + 1);
  };

  async function toggleProvider(provider) {
    const nextEnabled = Number(provider.is_enabled) !== 1;

    setActionId(provider.id);
    setNotice(null);
    setError("");

    try {
      const result = await apiRequest(
        `/admin/ai-providers/${provider.id}/status`,
        {
          method: "PATCH",
          body: { isEnabled: nextEnabled },
        },
      );

      if (!result?.success) {
        throw new Error(result?.message || "Unable to update provider status.");
      }

      setNotice({
        type: "success",
        message: result.message || "Provider status updated.",
      });

      refresh();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to update provider status.",
      });
    } finally {
      setActionId(null);
    }
  }

  const columns = [
    {
      key: "id",
      label: "ID",
    },
    {
      key: "name",
      label: "Provider",
      render: (provider) => (
        <div>
          <p className="font-semibold text-foreground">{provider.name}</p>
          <p className="text-xs text-muted-foreground">{provider.slug}</p>
        </div>
      ),
    },
    {
      key: "provider_type",
      label: "Type",
      render: (provider) => (
        <span className="capitalize">{provider.provider_type || "—"}</span>
      ),
    },
    {
      key: "base_url",
      label: "Base URL",
      render: (provider) => (
        <span className="max-w-xs truncate text-muted-foreground">
          {provider.base_url || "—"}
        </span>
      ),
    },
    {
      key: "default_model",
      label: "Default Model",
    },
    {
      key: "is_enabled",
      label: "Status",
      render: (provider) => (
        <StatusBadge
          status={Number(provider.is_enabled) === 1 ? "active" : "disabled"}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (provider) => {
        const enabled = Number(provider.is_enabled) === 1;
        const busy = actionId === provider.id;

        return (
          <>
            <button
              type="button"
              disabled={busy || loading || actionId !== null}
              onClick={() => toggleProvider(provider)}
              className={`rounded-lg px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                enabled
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {busy ? "Updating..." : enabled ? "Disable" : "Enable"}
            </button>
            <button
              type="button"
              onClick={() => startEditing(provider)}
              className="mr-2 rounded-lg border px-3 py-1.5"
            >
              Edit
            </button>
          </>
        );
      },
    },
    {
      key: "created_at",
      label: "Created At",
      render: (provider) => provider.created_at || "—",
    },
  ];

  return (
    <AdminPageContainer>
      <PageHeader
        title="AI Providers"
        description="View registered AI providers and control their enabled status."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowForm((current) => !current)}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              {showForm ? "Cancel" : "Add Provider"}
            </button>

            <button
              type="button"
              onClick={refresh}
              disabled={loading || actionId !== null || saving}
              className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              Refresh
            </button>
          </div>
        }
      />

      {showForm && (
        <form
          onSubmit={handleCreateProvider}
          className="space-y-5 rounded-2xl border border-border bg-card/90 p-5 shadow-sm"
        >
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Add AI Provider
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Register a provider. It will remain disabled until enabled.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Provider Name
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleFormChange}
                required
                minLength={2}
                maxLength={100}
                placeholder="e.g. My AI Provider"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Provider Type
              </label>
              <select
                name="providerType"
                value={form.providerType}
                onChange={handleFormChange}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              >
                <option value="external">External</option>
                <option value="local">Local</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Base URL
              </label>
              <input
                name="baseUrl"
                type="url"
                value={form.baseUrl}
                onChange={handleFormChange}
                required
                placeholder="https://api.example.com/v1"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Default Model
              </label>
              <input
                name="defaultModel"
                value={form.defaultModel}
                onChange={handleFormChange}
                required
                maxLength={200}
                placeholder="e.g. model-name"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            {form.providerType === "external" && (
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  API Key
                </label>
                <input
                  name="apiKey"
                  type="password"
                  value={form.apiKey}
                  onChange={handleFormChange}
                  required
                  autoComplete="new-password"
                  maxLength={4096}
                  placeholder="Enter your provider API key"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  The key is sent to your backend over your API connection and
                  encrypted before database storage.
                </p>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Provider"}
          </button>
        </form>
      )}

      {editingProvider && (
        <form
          onSubmit={handleUpdateProvider}
          className="mb-6 space-y-4 rounded-2xl border border-border bg-card/90 p-5 shadow-sm"
        >
          <h2 className="text-lg font-semibold">Edit AI Provider</h2>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Provider Name
            </label>
            <input
              name="name"
              value={editForm.name}
              onChange={handleEditChange}
              required
              minLength={2}
              maxLength={100}
              className="w-full rounded-lg border p-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Base URL</label>
            <input
              name="baseUrl"
              type="url"
              value={editForm.baseUrl}
              onChange={handleEditChange}
              required
              className="w-full rounded-lg border p-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Default Model
            </label>
            <input
              name="defaultModel"
              value={editForm.defaultModel}
              onChange={handleEditChange}
              required
              maxLength={200}
              className="w-full rounded-lg border p-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              New API Key (optional)
            </label>
            <input
              name="apiKey"
              type="password"
              value={editForm.apiKey}
              onChange={handleEditChange}
              autoComplete="new-password"
              placeholder="Leave blank to keep the existing key"
              className="w-full rounded-lg border p-2"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-lg bg-primary px-4 py-2 text-white disabled:opacity-50"
            >
              {savingEdit ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={cancelEditing}
              disabled={savingEdit}
              className="rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {notice && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            notice.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/100/10 text-emerald-600 dark:text-emerald-300"
              : "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300"
          }`}
        >
          {notice.message}
        </div>
      )}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Provider Setup Registry</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Existing provider integrations detected in this project. These entries document setup availability; they do not enable providers or perform live API tests.
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
            1 provider · 2 setups
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <article className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-foreground">Setup 1 · Google Gemini Chat</p>
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-300">Detected</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Chat integration using the Gemini provider configuration and SDK.</p>
            <p className="mt-3 text-xs text-muted-foreground">Evidence: <code>aiProviderOrchestrator.js</code>, <code>testGemini.js</code></p>
            <p className="mt-1 text-xs text-muted-foreground">Configuration: <code>GEMINI_API_KEY</code>, <code>GEMINI_MODEL</code></p>
          </article>

          <article className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-foreground">Setup 1 · Google Gemini Embeddings</p>
              <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-600 dark:text-amber-300">Detected · Disabled by default</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Gemini embeddings integration for knowledge indexing and semantic retrieval.</p>
            <p className="mt-3 text-xs text-muted-foreground">Evidence: <code>knowledgeEmbeddingService.js</code>, <code>.env.example</code></p>
            <p className="mt-1 text-xs text-muted-foreground">Configuration: <code>GEMINI_EMBEDDING_MODEL</code>, <code>GEMINI_EMBEDDING_DIMENSIONS</code>, <code>KNOWLEDGE_EMBEDDINGS_ENABLED</code></p>
          </article>
        </div>

        <p className="text-xs text-muted-foreground">
          Setup detection is separate from the registered provider records below. Live connectivity, capability validation, and user availability must be verified and approved separately by the Master Admin.
        </p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <DataTable
          columns={columns}
          data={providers}
          loading={loading}
          error={error}
          emptyMessage="No AI providers found."
        />

        <TablePagination
          pagination={pagination}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          disabled={loading || actionId !== null}
        />
      </section>

      <p className="text-xs text-muted-foreground">
        Enabling a provider changes its status only. Actual AI connectivity has
        not been implemented yet. Secret API keys are not displayed here.
      </p>
    </AdminPageContainer>
  );
}
