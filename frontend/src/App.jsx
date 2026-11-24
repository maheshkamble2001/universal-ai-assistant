import { Navigate, Route, Routes } from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import FeatureManagementPage from "./pages/admin/FeatureManagementPage";
import RequestsPage from "./pages/admin/RequestsPage";
import AuditLogsPage from "./pages/admin/AuditLogsPage";
import UsersPage from "./pages/admin/UsersPage";
import WorkspacesPage from "./pages/admin/WorkspacesPage";
import AIProvidersPage from "./pages/admin/AIProvidersPage";
import Login from "./pages/Login";
import ChatPage from "./pages/ChatPage";
import AIProfilesPage from "./pages/admin/AIProfilesPage";
import ApprovalsPage from "./pages/admin/ApprovalsPage";
import RolesPermissionsPage from "./pages/admin/RolesPermissionsPage";
import AdminSecurityPage from "./pages/admin/AdminSecurityPage";
import SystemOperationsPage from "./pages/admin/SystemOperationsPage";
import AIOperationsPage from "./pages/admin/AIOperationsPage";
import DiagnosticsPage from "./pages/admin/DiagnosticsPage";
import AIEvaluationPage from "./pages/admin/AIEvaluationPage";
import KnowledgeManagementPage from "./pages/admin/KnowledgeManagementPage";
import PageManagementPage from "./pages/admin/PageManagementPage";
import AdminDesignSystemPage from "./pages/admin/AdminDesignSystemPage";

import "./App.css";

function RequireAuth({ children }) {
  const token = sessionStorage.getItem("accessToken");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function RequireMasterAdmin({ children }) {
  const token = sessionStorage.getItem("accessToken");
  const userRaw = sessionStorage.getItem("user");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  let user;

  try {
    user = userRaw ? JSON.parse(userRaw) : null;
  } catch {
    user = null;
  }

  if (!user?.isMasterAdmin) {
    return <Navigate to="/chat" replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route path="/chat" element={<ChatPage />} />
      <Route
        path="/admin"
        element={
          <RequireMasterAdmin>
            <AdminLayout />
          </RequireMasterAdmin>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="workspaces" element={<WorkspacesPage />} />
        <Route path="ai-providers" element={<AIProvidersPage />} />
        <Route path="ai-profiles" element={<AIProfilesPage />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="roles" element={<RolesPermissionsPage />} />
        <Route path="security" element={<AdminSecurityPage />} />
        <Route path="system-operations" element={<SystemOperationsPage />} />
        <Route path="ai-operations" element={<AIOperationsPage />} />
        <Route path="ai-evaluation" element={<AIEvaluationPage />} />
        <Route path="knowledge" element={<KnowledgeManagementPage />} />
        <Route path="diagnostics" element={<DiagnosticsPage />} />
        <Route path="page-management" element={<PageManagementPage />} />
        <Route path="design-system" element={<AdminDesignSystemPage />} />
        <Route path="features" element={<FeatureManagementPage />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/admin" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
