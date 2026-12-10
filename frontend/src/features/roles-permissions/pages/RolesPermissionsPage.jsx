import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

const API = "/authorization";
const inputClass = "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary";
const buttonClass = "rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass = "rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

function protectedRole(role) {
  return Number(role?.id) === 1 || String(role?.name || "").toUpperCase() === "MASTER_ADMIN";
}

function getData(result, fallbackMessage) {
  if (!result?.success) throw new Error(result?.message || fallbackMessage);
  return result.data;
}

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [matrix, setMatrix] = useState({ assignments: [] });
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
  const [roleDetails, setRoleDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [roleForm, setRoleForm] = useState({ name: "", description: "" });
  const [roleFormMode, setRoleFormMode] = useState("closed");
  const [permissionForm, setPermissionForm] = useState({ name: "", description: "" });
  const [editingPermissionId, setEditingPermissionId] = useState("");
  const [userAssignment, setUserAssignment] = useState({ userId: "", roleId: "" });

  const loadData = useCallback(async (preferredRoleId = selectedRoleId) => {
    setLoading(true);
    setError("");
    try {
      const [roleResult, permissionResult, matrixResult] = await Promise.all([
        apiRequest(`${API}/roles`),
        apiRequest(`${API}/permissions`),
        apiRequest(`${API}/permission-matrix`),
      ]);
      const nextRoles = getData(roleResult, "Unable to load roles.") || [];
      const nextPermissions = getData(permissionResult, "Unable to load permissions.") || [];
      const nextMatrix = getData(matrixResult, "Unable to load permission matrix.") || { assignments: [] };
      setRoles(nextRoles);
      setPermissions(nextPermissions);
      setMatrix(nextMatrix);
      const nextId = nextRoles.some((role) => String(role.id) === String(preferredRoleId))
        ? String(preferredRoleId)
        : String(nextRoles.find((role) => !protectedRole(role))?.id || nextRoles[0]?.id || "");
      setSelectedRoleId(nextId);
      if (nextId) {
        const detailResult = await apiRequest(`${API}/roles/${nextId}`);
        const detail = getData(detailResult, "Unable to load role details.");
        setRoleDetails(detail);
        const permissionResultForRole = await apiRequest(`${API}/roles/${nextId}/permissions`);
        const rolePermissionData = getData(permissionResultForRole, "Unable to load role permissions.");
        setSelectedPermissionIds((rolePermissionData?.permissions || []).map((permission) => Number(permission.id)));
      } else {
        setRoleDetails(null);
        setSelectedPermissionIds([]);
      }
    } catch (err) {
      setError(err.message || "Unable to load roles and permissions.");
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => { loadData(""); }, [loadData]);

  const selectedRole = useMemo(
    () => roles.find((role) => String(role.id) === String(selectedRoleId)),
    [roles, selectedRoleId],
  );

  async function chooseRole(roleId) {
    setSelectedRoleId(String(roleId));
    setNotice("");
    setError("");
    setSaving(true);
    try {
      const [detailResult, permissionResult] = await Promise.all([
        apiRequest(`${API}/roles/${roleId}`),
        apiRequest(`${API}/roles/${roleId}/permissions`),
      ]);
      setRoleDetails(getData(detailResult, "Unable to load role details."));
      const data = getData(permissionResult, "Unable to load role permissions.");
      setSelectedPermissionIds((data?.permissions || []).map((permission) => Number(permission.id)));
    } catch (err) {
      setError(err.message || "Unable to load selected role.");
    } finally {
      setSaving(false);
    }
  }

  function togglePermission(id) {
    setSelectedPermissionIds((current) => current.includes(Number(id))
      ? current.filter((item) => item !== Number(id))
      : [...current, Number(id)]);
  }

  async function runMutation(action, successMessage, roleId = selectedRoleId) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await action();
      if (result && Object.prototype.hasOwnProperty.call(result, "success")) {
        getData(result, "The operation could not be completed.");
      }
      setNotice(successMessage);
      await loadData(roleId);
      return true;
    } catch (err) {
      setError(err.message || "The operation could not be completed.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveRolePermissions() {
    if (!selectedRole || protectedRole(selectedRole)) return;
    await runMutation(
      () => apiRequest(`${API}/roles/${selectedRole.id}/permissions`, {
        method: "PUT", body: { permissionIds: selectedPermissionIds },
      }),
      "Role permissions updated successfully.",
    );
  }

  async function submitRole(event) {
    event.preventDefault();
    const editing = roleFormMode === "edit" && selectedRole;
    const endpoint = editing ? `${API}/roles/${selectedRole.id}` : `${API}/roles`;
    const method = editing ? "PATCH" : "POST";
    const body = editing
      ? { description: roleForm.description }
      : roleForm;
    const ok = await runMutation(
      () => apiRequest(endpoint, { method, body }),
      editing ? "Role description updated." : "Role created successfully.",
    );
    if (ok) {
      setRoleForm({ name: "", description: "" });
      setRoleFormMode("closed");
    }
  }

  async function removeRole(role) {
    if (!window.confirm(`Delete role "${role.name}"? This cannot be undone.`)) return;
    await runMutation(
      () => apiRequest(`${API}/roles/${role.id}`, { method: "DELETE" }),
      "Role deleted successfully.",
      "",
    );
  }

  function startEditRole() {
    if (!selectedRole || protectedRole(selectedRole)) return;
    setRoleFormMode("edit");
    setRoleForm({ name: selectedRole.name, description: selectedRole.description || "" });
  }

  async function submitPermission(event) {
    event.preventDefault();
    const editing = Boolean(editingPermissionId);
    const endpoint = editing ? `${API}/permissions/${editingPermissionId}` : `${API}/permissions`;
    const body = editing
      ? { description: permissionForm.description }
      : permissionForm;
    const ok = await runMutation(
      () => apiRequest(endpoint, { method: editing ? "PATCH" : "POST", body }),
      editing ? "Permission description updated." : "Permission created successfully.",
    );
    if (ok) {
      setPermissionForm({ name: "", description: "" });
      setEditingPermissionId("");
    }
  }

  async function removePermission(permission) {
    if (!window.confirm(`Delete permission "${permission.name}" and its role mappings?`)) return;
    await runMutation(
      () => apiRequest(`${API}/permissions/${permission.id}`, { method: "DELETE" }),
      "Permission deleted successfully.",
    );
  }

  async function assignUserRole(event) {
    event.preventDefault();
    const userId = userAssignment.userId.trim();
    if (!userId || !userAssignment.roleId) return;
    await runMutation(
      () => apiRequest(`${API}/users/${encodeURIComponent(userId)}/role`, {
        method: "PATCH", body: { roleId: Number(userAssignment.roleId) },
      }),
      "User role assigned successfully.",
    );
    setUserAssignment({ userId: "", roleId: "" });
  }

  const rolePermissionLookup = useMemo(() => {
    const lookup = new Map();
    (matrix.assignments || []).forEach((assignment) => {
      lookup.set(String(assignment.roleId), new Set((assignment.permissionIds || []).map(Number)));
    });
    return lookup;
  }, [matrix]);

  return (
    <AdminPageContainer>
      <PageHeader
        title="Roles & Permissions"
        description="Manage system roles, permission access, and user role assignments."
        actions={<button type="button" onClick={() => loadData(selectedRoleId)} disabled={loading || saving} className={buttonClass}>Refresh</button>}
      />

      <section className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
        MASTER_ADMIN and USER are reserved system roles. MASTER_ADMIN access is immutable. The backend independently enforces Master Admin authorization for every management API.
      </section>

      {error && <ErrorState message={error} onRetry={() => loadData(selectedRoleId)} />}
      {notice && <p role="status" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">{notice}</p>}

      {loading ? <LoadingState message="Loading roles, permissions and access matrix..." /> : (
        <>
          <div className="grid gap-5 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,2fr)]">
            <section className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-foreground">Roles ({roles.length})</h2>
                <button type="button" className={buttonClass} onClick={() => { setRoleFormMode("create"); setRoleForm({ name: "", description: "" }); }}>New role</button>
              </div>
              <div className="mt-3 space-y-2">
                {roles.map((role) => (
                  <button key={role.id} type="button" onClick={() => chooseRole(role.id)} className={`w-full rounded-xl border p-3 text-left transition ${selectedRoleId === String(role.id) ? "border-primary/50 bg-primary/10" : "border-border hover:bg-muted"}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">{role.name}</span>
                      {protectedRole(role) || Number(role.id) === 2 || role.name === "USER" ? <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">System</span> : null}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">{role.description || "No description"}</span>
                  </button>
                ))}
                {!roles.length && <p className="py-4 text-sm text-muted-foreground">No roles found.</p>}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-foreground">{roleDetails?.name || selectedRole?.name || "Select a role"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{roleDetails?.description || selectedRole?.description || "Choose a role to manage its access."}</p>
                  {roleDetails?.created_at && <p className="mt-1 text-xs text-muted-foreground">Created: {roleDetails.created_at}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedRole && !protectedRole(selectedRole) && selectedRole.name !== "USER" && <>
                    <button type="button" className={buttonClass} onClick={startEditRole}>Edit description</button>
                    <button type="button" className={buttonClass} onClick={() => removeRole(selectedRole)} disabled={saving}>Delete role</button>
                  </>}
                </div>
              </div>

              {roleFormMode !== "closed" && (
                <form onSubmit={submitRole} className="mt-4 grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2">
                  <label className="text-sm text-foreground">Role name
                    <input className={inputClass} value={roleForm.name} disabled={Boolean(selectedRole)} onChange={(event) => setRoleForm((value) => ({ ...value, name: event.target.value }))} required />
                  </label>
                  <label className="text-sm text-foreground">Description
                    <input className={inputClass} value={roleForm.description} onChange={(event) => setRoleForm((value) => ({ ...value, description: event.target.value }))} maxLength={500} />
                  </label>
                  <div className="flex gap-2 sm:col-span-2">
                    <button className={primaryButtonClass} disabled={saving} type="submit">{saving ? "Saving..." : "Save role"}</button>
                    <button className={buttonClass} type="button" onClick={() => setRoleFormMode("closed")}>Cancel</button>
                  </div>
                </form>
              )}

              {roleFormMode === "closed" && (
                <>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <div><h3 className="text-sm font-semibold text-foreground">Permission assignment</h3><p className="mt-1 text-xs text-muted-foreground">Select permissions for this role. Changes are saved through the role-permissions API.</p></div>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">{selectedPermissionIds.length} selected</span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {permissions.map((permission) => (
                      <label key={permission.id} className="flex items-start gap-3 rounded-xl border border-border bg-background p-3">
                        <input type="checkbox" checked={selectedPermissionIds.includes(Number(permission.id))} disabled={!selectedRole || protectedRole(selectedRole) || saving} onChange={() => togglePermission(permission.id)} className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary" />
                        <span className="min-w-0"><span className="block break-all text-sm font-medium text-foreground">{permission.name}</span><span className="mt-1 block text-xs text-muted-foreground">{permission.description || "No description"}</span></span>
                      </label>
                    ))}
                    {!permissions.length && <p className="text-sm text-muted-foreground">No permissions have been created.</p>}
                  </div>
                  <div className="mt-5 flex justify-end">
                    <button type="button" onClick={saveRolePermissions} disabled={!selectedRole || protectedRole(selectedRole) || saving} className={primaryButtonClass}>{saving ? "Saving..." : "Save permissions"}</button>
                  </div>
                </>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
            <div className="mb-4"><h2 className="font-semibold text-foreground">Permission matrix</h2><p className="mt-1 text-xs text-muted-foreground">Live matrix loaded from the permission-matrix API.</p></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead><tr className="border-b border-border"><th className="p-3 font-semibold text-foreground">Role</th>{permissions.map((permission) => <th key={permission.id} className="max-w-40 p-3 font-medium text-muted-foreground"><span className="block break-all">{permission.name}</span></th>)}</tr></thead>
                <tbody>{roles.map((role) => {
                  const assigned = rolePermissionLookup.get(String(role.id)) || new Set();
                  return <tr key={role.id} className="border-b border-border last:border-0"><th className="p-3 font-medium text-foreground">{role.name}</th>{permissions.map((permission) => <td key={permission.id} className="p-3 text-center">{assigned.has(Number(permission.id)) ? <span className="font-bold text-emerald-600" aria-label="Granted">✓</span> : <span className="text-muted-foreground">—</span>}</td>)}</tr>;
                })}</tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
              <h2 className="font-semibold text-foreground">Permission catalogue</h2>
              <form onSubmit={submitPermission} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-sm text-foreground">Permission key
                  <input className={inputClass} value={permissionForm.name} disabled={Boolean(editingPermissionId)} onChange={(event) => setPermissionForm((value) => ({ ...value, name: event.target.value }))} placeholder="e.g. users.read" required />
                </label>
                <label className="text-sm text-foreground">Description
                  <input className={inputClass} value={permissionForm.description} onChange={(event) => setPermissionForm((value) => ({ ...value, description: event.target.value }))} maxLength={500} placeholder="Describe access" />
                </label>
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" className={primaryButtonClass} disabled={saving}>{editingPermissionId ? "Update description" : "Create permission"}</button>
                  {editingPermissionId && <button type="button" className={buttonClass} onClick={() => { setEditingPermissionId(""); setPermissionForm({ name: "", description: "" }); }}>Cancel edit</button>}
                </div>
              </form>
              <div className="mt-4 space-y-2">
                {permissions.map((permission) => <div key={permission.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
                  <div className="min-w-0"><p className="break-all text-sm font-medium text-foreground">{permission.name}</p><p className="text-xs text-muted-foreground">{permission.description || "No description"}</p></div>
                  <div className="flex gap-2">
                    <button type="button" className={buttonClass} onClick={() => { setEditingPermissionId(String(permission.id)); setPermissionForm({ name: permission.name, description: permission.description || "" }); }}>Edit</button>
                    <button type="button" className={buttonClass} disabled={saving} onClick={() => removePermission(permission)}>Delete</button>
                  </div>
                </div>)}
                {!permissions.length && <p className="text-sm text-muted-foreground">No permissions found.</p>}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm">
              <h2 className="font-semibold text-foreground">Assign role to user</h2>
              <p className="mt-1 text-xs text-muted-foreground">Assign an existing non-MASTER_ADMIN role using the user-role API. The Master Admin account is protected by the backend.</p>
              <form onSubmit={assignUserRole} className="mt-4 space-y-3">
                <label className="block text-sm text-foreground">User ID
                  <input className={inputClass} inputMode="numeric" pattern="[1-9][0-9]*" value={userAssignment.userId} onChange={(event) => setUserAssignment((value) => ({ ...value, userId: event.target.value }))} placeholder="Enter user ID" required />
                </label>
                <label className="block text-sm text-foreground">New role
                  <select className={inputClass} value={userAssignment.roleId} onChange={(event) => setUserAssignment((value) => ({ ...value, roleId: event.target.value }))} required>
                    <option value="">Select role</option>
                    {roles.filter((role) => !protectedRole(role)).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                  </select>
                </label>
                <button type="submit" className={primaryButtonClass} disabled={saving || !userAssignment.userId || !userAssignment.roleId}>Assign role</button>
              </form>
            </section>
          </div>
        </>
      )}
    </AdminPageContainer>
  );
}
