import { useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import { useServerTable } from "../../../hooks/useServerTable";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import SearchInput from "../../../components/common/SearchInput";
import DataTable from "../../../components/common/DataTable";
import TablePagination from "../../../components/common/TablePagination";

export default function WorkspacesPage() {
  const [search, setSearch] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const debouncedSearch = useDebouncedValue(search, 350);

  const {
    data,
    pagination,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setFilter,
    setPageSize,
    refresh,
  } = useServerTable({
    endpoint: "/admin/workspaces",
    initialPageSize: 10,
    initialFilters: { search: "" },
  });

  useEffect(() => {
    setFilter("search", debouncedSearch);
  }, [debouncedSearch, setFilter]);

  async function handleCreateWorkspace(event) {
    event.preventDefault();
    const name = workspaceName.trim();

    if (!name) {
      setFormError("Please enter a workspace name.");
      return;
    }

    setCreating(true);
    setFormError("");
    setSuccessMessage("");

    try {
      const result = await apiRequest("/admin/workspaces", {
        method: "POST",
        body: { name },
      });

      if (!result?.success) {
        throw new Error(result?.message || "Unable to create workspace.");
      }

      setWorkspaceName("");
      setShowCreateForm(false);
      setSuccessMessage(result.message || "Workspace created successfully.");
      refresh();
    } catch (err) {
      setFormError(err.message || "Unable to create workspace.");
    } finally {
      setCreating(false);
    }
  }

  const columns = [
    { key: "id", label: "ID" },
    { key: "name", label: "Workspace Name" },
    { key: "slug", label: "Slug" },
    {
      key: "owner_name",
      label: "Owner",
      render: (workspace) => workspace.owner_name || "—",
    },
    {
      key: "owner_email",
      label: "Owner Email",
      render: (workspace) => workspace.owner_email || "—",
    },
    {
      key: "member_count",
      label: "Members",
      render: (workspace) => workspace.member_count ?? 0,
    },
    {
      key: "created_at",
      label: "Created At",
      render: (workspace) => workspace.created_at || "—",
    },
  ];

  return (
    <AdminPageContainer>
      <PageHeader
        title="Workspaces Management"
        description="View, search and create workspaces."
        actions={
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((current) => !current);
              setFormError("");
              setSuccessMessage("");
            }}
            className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
          >
            {showCreateForm ? "Cancel" : "Create Workspace"}
          </button>
        }
      />

      {successMessage && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-300"
        >
          {successMessage}
        </div>
      )}

      {showCreateForm && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-foreground">Create workspace</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a workspace to organize platform activity.
            </p>
          </div>
          <form
            onSubmit={handleCreateWorkspace}
            className="flex flex-col gap-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="workspaceName"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Workspace Name
              </label>
              <input
                id="workspaceName"
                type="text"
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
                placeholder="Enter workspace name"
                maxLength={100}
                required
                disabled={creating}
                className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={creating || !workspaceName.trim()}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create workspace"}
            </button>
          </form>
          {formError && (
            <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">
              {formError}
            </p>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm sm:p-5">
        <SearchInput
          label="Search workspaces"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setSuccessMessage("");
          }}
          placeholder="Search workspace name or slug..."
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Workspace directory</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Workspace owners, membership and creation details
            </p>
          </div>
          <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            {pagination?.totalRecords ?? data.length} records
          </span>
        </div>
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          error={error}
          emptyMessage="No workspaces found."
        />
        <TablePagination
          pagination={pagination}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          disabled={loading}
        />
      </section>
    </AdminPageContainer>
  );
}
