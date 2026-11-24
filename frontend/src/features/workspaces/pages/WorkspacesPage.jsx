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
    initialFilters: {
      search: "",
    },
  });

  // Search is applied after the debounce delay.
  // Updating a filter resets pagination to page 1.
  // const applySearch = (value) => {
  //   setFilter("search", value);
  // };

  // The debounce hook returns the latest stable search value.
  // This effect-free synchronization is handled below through
  // the search input's debounced value.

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
    {
      key: "id",
      label: "ID",
    },
    {
      key: "name",
      label: "Workspace Name",
    },
    {
      key: "slug",
      label: "Slug",
    },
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
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            {showCreateForm ? "Cancel" : "Create Workspace"}
          </button>
        }
      />

      {successMessage && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {successMessage}
        </div>
      )}

      {showCreateForm && (
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Create Workspace
          </h2>

          <form
            onSubmit={handleCreateWorkspace}
            className="flex flex-col gap-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="workspaceName"
                className="mb-1.5 block text-sm font-medium text-gray-700"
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
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
              />
            </div>

            <button
              type="submit"
              disabled={creating || !workspaceName.trim()}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create"}
            </button>
          </form>

          {formError && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {formError}
            </p>
          )}
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-4">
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

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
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
