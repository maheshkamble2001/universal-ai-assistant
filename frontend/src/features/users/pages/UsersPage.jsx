import { useEffect, useState } from "react";
import { useServerTable } from "../../../hooks/useServerTable";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import SearchInput from "../../../components/common/SearchInput";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import TablePagination from "../../../components/common/TablePagination";
import StatusBadge from "../../../components/common/StatusBadge";

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);

  const {
    data,
    pagination,
    page,
    pageSize,
    loading,
    error,
    filters,
    setPage,
    setFilter,
    setPageSize,
    refresh,
  } = useServerTable({
    endpoint: "/admin/users",
    initialPageSize: 10,
    initialFilters: {
      search: "",
      role: "all",
      status: "all",
    },
  });

  useEffect(() => {
    setFilter("search", debouncedSearch);
  }, [debouncedSearch, setFilter]);

  const columns = [
    { key: "id", label: "ID" },
    { key: "full_name", label: "Full Name" },
    { key: "email", label: "Email" },
    {
      key: "role_name",
      label: "Role",
      render: (user) => user.role_name || "—",
    },
    {
      key: "is_active",
      label: "Status",
      render: (user) => (
        <StatusBadge status={user.is_active ? "active" : "inactive"} />
      ),
    },
    {
      key: "created_at",
      label: "Created At",
      render: (user) => user.created_at || "—",
    },
  ];

  return (
    <AdminPageContainer>
      <PageHeader
        title="Users Management"
        description="View and search registered users."
        actions={
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Refresh
          </button>
        }
      />

      <section className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm sm:p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Find users</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Search by name or email, then narrow the results by role and status.
          </p>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <SearchInput
            label="Search users"
            value={search}
            onChange={setSearch}
            placeholder="Search name or email..."
          />
          <FilterSelect
            label="Role"
            value={filters.role || "all"}
            onChange={(value) => setFilter("role", value)}
            options={[
              { value: "all", label: "All roles" },
              { value: "admin", label: "Admin" },
              { value: "user", label: "User" },
            ]}
          />
          <FilterSelect
            label="Status"
            value={filters.status || "all"}
            onChange={(value) => setFilter("status", value)}
            options={[
              { value: "all", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Registered users</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Account details and current access status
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
          emptyMessage="No users found."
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
