
import { useCallback, useEffect, useState } from "react";
import { apiRequest, buildQueryString } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import DataTable from "../../../components/common/DataTable";
import TablePagination from "../../../components/common/TablePagination";
import StatusBadge from "../../../components/common/StatusBadge";

export default function AIProfilesPage() {
  const [profiles, setProfiles] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [providers, setProviders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    workspaceId: "",
    name: "",
    providerId: "",
    model: "",
    systemInstructions: "",
  });

  const refresh = () => setRefreshKey((current) => current + 1);

  const loadOptions = useCallback(async (signal) => {
    setOptionsLoading(true);

    try {
      const [workspaceResult, providerResult] = await Promise.all([
        apiRequest(
          `/admin/workspaces${buildQueryString({ page: 1, limit: 100 })}`,
          { signal },
        ),
        apiRequest(
          `/admin/ai-providers${buildQueryString({ page: 1, limit: 100 })}`,
          { signal },
        ),
      ]);

      if (
        !workspaceResult?.success ||
        !Array.isArray(workspaceResult.data)
      ) {
        throw new Error(
          workspaceResult?.message || "Unable to load workspaces.",
        );
      }

      if (
        !providerResult?.success ||
        !Array.isArray(providerResult.data)
      ) {
        throw new Error(
          providerResult?.message || "Unable to load AI providers.",
        );
      }

      setWorkspaces(workspaceResult.data);
      setProviders(
        providerResult.data.filter(
          (provider) => Number(provider.is_enabled) === 1,
        ),
      );
    } catch (err) {
      if (err.name !== "AbortError") {
        setNotice({
          type: "error",
          message: err.message || "Unable to load form options.",
        });
      }
    } finally {
      if (!signal.aborted) setOptionsLoading(false);
    }
  }, []);

  const loadProfiles = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const query = buildQueryString({
        page,
        limit: pageSize,
        search: search.trim(),
      });

      const result = await apiRequest(`/admin/ai-profiles${query}`, {
        signal,
      });

      if (!result?.success || !Array.isArray(result.data)) {
        throw new Error(result?.message || "Unable to load AI profiles.");
      }

      setProfiles(result.data);
      setPagination(result.pagination ?? null);
    } catch (err) {
      if (err.name === "AbortError") return;
      setProfiles([]);
      setPagination(null);
      setError(err.message || "Unable to load AI profiles.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    const controller = new AbortController();
    loadOptions(controller.signal);
    return () => controller.abort();
  }, [loadOptions]);

  useEffect(() => {
    const controller = new AbortController();
    loadProfiles(controller.signal);
    return () => controller.abort();
  }, [loadProfiles, refreshKey]);

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => {
      const next = { ...current, [name]: value };

      if (name === "providerId") {
        const provider = providers.find(
          (item) => String(item.id) === value,
        );
        next.model = provider?.default_model || "";
      }

      return next;
    });
  }

  function resetForm() {
    setForm({
      workspaceId: "",
      name: "",
      providerId: "",
      model: "",
      systemInstructions: "",
    });
    setShowForm(false);
  }

  async function handleCreateProfile(event) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);

    try {
      const result = await apiRequest("/admin/ai-profiles", {
        method: "POST",
        body: {
          workspaceId: Number(form.workspaceId),
          name: form.name.trim(),
          providerId: Number(form.providerId),
          model: form.model.trim(),
          systemInstructions: form.systemInstructions.trim(),
        },
      });

      if (!result?.success) {
        throw new Error(result?.message || "Unable to create AI profile.");
      }

      setNotice({
        type: "success",
        message: result.message || "AI profile created successfully.",
      });

      resetForm();
      setPage(1);
      refresh();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to create AI profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleProfile(profile) {
    const nextEnabled = Number(profile.is_enabled) !== 1;
    setActionId(profile.id);
    setNotice(null);

    try {
      const result = await apiRequest(
        `/admin/ai-profiles/${profile.id}/status`,
        {
          method: "PATCH",
          body: { isEnabled: nextEnabled },
        },
      );

      if (!result?.success) {
        throw new Error(result?.message || "Unable to update profile status.");
      }

      setNotice({
        type: "success",
        message: result.message || "Profile status updated.",
      });

      refresh();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to update profile status.",
      });
    } finally {
      setActionId(null);
    }
  }

  const columns = [
    { key: "id", label: "ID" },
    {
      key: "name",
      label: "Profile",
      render: (profile) => (
        <div>
          <p className="font-semibold text-foreground">{profile.name}</p>
          <p className="text-xs text-muted-foreground">{profile.model}</p>
        </div>
      ),
    },
    {
      key: "workspace_name",
      label: "Workspace",
      render: (profile) => profile.workspace_name || "—",
    },
    {
      key: "provider_name",
      label: "Provider",
      render: (profile) => profile.provider_name || "—",
    },
    {
      key: "is_enabled",
      label: "Status",
      render: (profile) => (
        <StatusBadge
          status={Number(profile.is_enabled) === 1 ? "active" : "disabled"}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (profile) => {
        const enabled = Number(profile.is_enabled) === 1;
        const busy = actionId === profile.id;

        return (
          <button
            type="button"
            disabled={busy || loading || actionId !== null}
            onClick={() => toggleProfile(profile)}
            className={`rounded-lg px-3 py-2 text-sm font-medium text-white disabled:opacity-50 ${
              enabled
                ? "bg-red-600 hover:bg-red-700"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {busy ? "Updating..." : enabled ? "Disable" : "Enable"}
          </button>
        );
      },
    },
    {
      key: "created_at",
      label: "Created At",
      render: (profile) => profile.created_at || "—",
    },
  ];

  return (
    <AdminPageContainer>
      <PageHeader
        title="AI Profiles"
        description="Create and manage workspace-specific AI configurations."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm((current) => !current);
                setNotice(null);
              }}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              {showForm ? "Cancel" : "Add Profile"}
            </button>

            <button
              type="button"
              onClick={refresh}
              disabled={loading || saving || actionId !== null}
              className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              Refresh
            </button>
          </div>
        }
      />

      {showForm && (
        <form
          onSubmit={handleCreateProfile}
          className="space-y-5 rounded-2xl border border-border bg-card/90 p-5 shadow-sm"
        >
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Create AI Profile
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              New profiles are disabled until you enable them.
            </p>
          </div>

          {optionsLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading workspaces and providers...
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Workspace
                </label>
                <select
                  name="workspaceId"
                  value={form.workspaceId}
                  onChange={handleFormChange}
                  required
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  <option value="">Select workspace</option>
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
                {workspaces.length === 0 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Create a workspace first.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Enabled AI Provider
                </label>
                <select
                  name="providerId"
                  value={form.providerId}
                  onChange={handleFormChange}
                  required
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                >
                  <option value="">Select provider</option>
                  {providers.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.name}
                    </option>
                  ))}
                </select>
                {providers.length === 0 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Enable an AI provider first.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Profile Name
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleFormChange}
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="e.g. Coding Assistant"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Model
                </label>
                <input
                  name="model"
                  value={form.model}
                  onChange={handleFormChange}
                  required
                  maxLength={200}
                  placeholder="Provider model name"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  System Instructions
                </label>
                <textarea
                  name="systemInstructions"
                  value={form.systemInstructions}
                  onChange={handleFormChange}
                  maxLength={10000}
                  rows={5}
                  placeholder="Describe how this AI profile should respond..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Maximum 10,000 characters.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={
                saving ||
                optionsLoading ||
                workspaces.length === 0 ||
                providers.length === 0
              }
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>

            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="rounded-xl border border-border bg-background px-5 py-2.5 text-sm text-foreground transition hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search profiles, models, workspaces..."
          className="w-full rounded-xl border border-border bg-background bg-card px-3 py-2.5 text-sm sm:max-w-md"
        />
      </div>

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

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <DataTable
          columns={columns}
          data={profiles}
          loading={loading}
          error={error}
          emptyMessage="No AI profiles found."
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
        Profiles store configuration only. Actual AI chat integration with a
        selected profile is a separate implementation step.
      </p>
    </AdminPageContainer>
  );
}
