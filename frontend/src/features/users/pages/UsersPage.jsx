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
import { apiRequest } from "../../../lib/apiClient";

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [mutatingUserId, setMutatingUserId] = useState(null);
  const debouncedSearch = useDebouncedValue(search, 350);

  const {
    data, pagination, page, pageSize, loading, error, filters,
    setPage, setFilter, setPageSize, refresh,
  } = useServerTable({
    endpoint: "/admin/users",
    initialPageSize: 10,
    initialFilters: { search: "", role: "all", status: "all" },
  });

  useEffect(() => { setFilter("search", debouncedSearch); }, [debouncedSearch, setFilter]);

  async function editUser(user) {
    const name = window.prompt("Enter the user's new name:", user.name);
    if (name === null) return;
    if (name.trim() === user.name) return;
    setMutatingUserId(user.id); setActionError(""); setActionNotice("");
    try {
      const result = await apiRequest(`/admin/users/${user.id}`, {
        method: "PATCH", body: { name: name.trim() },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to update user.");
      setActionNotice("User profile updated successfully."); refresh();
    } catch (err) { setActionError(err.message || "Unable to update user."); }
    finally { setMutatingUserId(null); }
  }

  async function toggleUserStatus(user) {
    const nextStatus = !user.isActive;
    const confirmed = window.confirm(`Are you sure you want to ${nextStatus ? "activate" : "deactivate"} this user?`);
    if (!confirmed) return;
    setMutatingUserId(user.id); setActionError(""); setActionNotice("");
    try {
      const result = await apiRequest(`/admin/users/${user.id}/status`, {
        method: "PATCH", body: { isActive: nextStatus },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to update user status.");
      setActionNotice(`User ${nextStatus ? "activated" : "deactivated"} successfully.`); refresh();
    } catch (err) { setActionError(err.message || "Unable to update user status."); }
    finally { setMutatingUserId(null); }
  }

  const columns = [
    { key: "id", label: "ID" },
    { key: "name", label: "Full Name" },
    { key: "email", label: "Email" },
    {
      key: "roleId", label: "Role",
      render: (user) => user.isMasterAdmin ? "MASTER_ADMIN" : user.roleId === 2 ? "USER" : `Role #${user.roleId}`,
    },
    { key: "isActive", label: "Status", render: (user) => <StatusBadge status={user.isActive ? "active" : "inactive"} /> },
    { key: "createdAt", label: "Created At", render: (user) => user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—" },
    {
      key: "actions", label: "Actions",
      render: (user) => user.isMasterAdmin || user.id === 1 ? (
        <span className="text-xs text-muted-foreground">Protected account</span>
      ) : (
        <div className="flex items-center gap-2">
          <button type="button" disabled={mutatingUserId === user.id} onClick={() => editUser(user)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">
            Edit
          </button>
          <button type="button" disabled={mutatingUserId === user.id} onClick={() => toggleUserStatus(user)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50">
            {mutatingUserId === user.id ? "Saving..." : user.isActive ? "Deactivate" : "Activate"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <AdminPageContainer>
      <PageHeader
        title="Users Management"
        description="View, search, update and manage registered user accounts."
        actions={<button type="button" onClick={refresh} disabled={loading} className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50">Refresh</button>}
      />
      {actionError && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600">{actionError}</div>}
      {actionNotice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700">{actionNotice}</div>}
      <section className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm sm:p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Find users</h2>
          <p className="mt-1 text-xs text-muted-foreground">Search by name or email, then narrow the results by role and status.</p>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <SearchInput label="Search users" value={search} onChange={setSearch} placeholder="Search name or email..." />
          <FilterSelect label="Role" value={filters.role || "all"} onChange={(value) => setFilter("role", value)} options={[{ value: "all", label: "All roles" }, { value: "admin", label: "Admin" }, { value: "user", label: "User" }]} />
          <FilterSelect label="Status" value={filters.status || "all"} onChange={(value) => setFilter("status", value)} options={[{ value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
          <div><h2 className="text-sm font-semibold text-foreground">Registered users</h2><p className="mt-0.5 text-xs text-muted-foreground">Account details and current access status</p></div>
          <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">{pagination?.totalRecords ?? data.length} records</span>
        </div>
        <DataTable columns={columns} data={data} loading={loading} error={error} emptyMessage="No users found." />
        <TablePagination pagination={pagination} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} disabled={loading} />
      </section>
    </AdminPageContainer>
  );
}
