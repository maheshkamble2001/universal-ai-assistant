import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/admin/roles");
      if (!result?.success) throw new Error(result?.message || "Unable to load roles.");
      setRoles(result.data?.roles || []);
      setPermissions(result.data?.permissions || []);
      const firstEditable = (result.data?.roles || []).find((role) => !role.is_protected);
      const initialId = selectedRoleId || String(firstEditable?.id || "");
      setSelectedRoleId(initialId);
      const activeRole = (result.data?.roles || []).find((role) => String(role.id) === initialId);
      setSelectedPermissionIds((activeRole?.permissions || []).map((permission) => permission.id));
    } catch (err) {
      setError(err.message || "Unable to load roles.");
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => { loadRoles(); }, [loadRoles]);

  const selectedRole = useMemo(
    () => roles.find((role) => String(role.id) === selectedRoleId),
    [roles, selectedRoleId],
  );

  function chooseRole(value) {
    setSelectedRoleId(value);
    const role = roles.find((item) => String(item.id) === value);
    setSelectedPermissionIds((role?.permissions || []).map((permission) => permission.id));
    setNotice("");
  }

  function togglePermission(id) {
    setSelectedPermissionIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  }

  async function savePermissions() {
    if (!selectedRole || selectedRole.is_protected) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/admin/roles/${selectedRole.id}/permissions`, {
        method: "PUT",
        body: { permissionIds: selectedPermissionIds },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save permissions.");
      setNotice(result.message || "Permissions saved.");
      await loadRoles();
    } catch (err) {
      setError(err.message || "Unable to save permissions.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Roles & Permissions" description="Review role access and manage permissions for non-protected roles." actions={<button type="button" onClick={loadRoles} disabled={loading || saving} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Refresh</button>} />
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        The single MASTER_ADMIN role is immutable and cannot be edited here. All admin API routes also enforce Master Admin authorization on the server.
      </section>
      {error && <ErrorState message={error} onRetry={loadRoles} />}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? <LoadingState message="Loading roles and permissions..." /> : (
        <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-900">System roles</h2>
            <div className="mt-3 space-y-2">
              {roles.map((role) => <button key={role.id} type="button" onClick={() => chooseRole(String(role.id))} className={`w-full rounded-lg border p-3 text-left ${selectedRoleId === String(role.id) ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"}`}>
                <span className="block text-sm font-semibold text-slate-900">{role.name}</span>
                <span className="mt-1 block text-xs text-slate-500">{role.description || "No description"}</span>
                {role.is_protected ? <span className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Protected</span> : null}
              </button>)}
            </div>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-semibold text-slate-900">{selectedRole?.name || "Select a role"}</h2><p className="mt-1 text-sm text-slate-500">{selectedRole?.is_protected ? "Protected role — read only." : "Select the permissions this role should receive."}</p></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{selectedPermissionIds.length} selected</span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {permissions.map((permission) => <label key={permission.id} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
                <input type="checkbox" checked={selectedPermissionIds.includes(permission.id)} disabled={!selectedRole || selectedRole.is_protected || saving} onChange={() => togglePermission(permission.id)} className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span><span className="block text-sm font-medium text-slate-800">{permission.name}</span><span className="mt-1 block text-xs text-slate-500">{permission.description}</span></span>
              </label>)}
            </div>
            <div className="mt-5 flex justify-end">
              <button type="button" onClick={savePermissions} disabled={!selectedRole || selectedRole.is_protected || saving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Saving..." : "Save permissions"}</button>
            </div>
          </section>
        </div>
      )}
    </AdminPageContainer>
  );
}
