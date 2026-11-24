import { lazy } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import AdminLayout from "../layouts/AdminLayout";
import ProtectedRoute from "./ProtectedRoute";
import MasterAdminRoute from "./MasterAdminRoute";

const Login = lazy(() => import("../pages/Login"));
const ChatPage = lazy(() => import("../pages/ChatPage"));
const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard"));
const UsersPage = lazy(() => import("../pages/admin/UsersPage"));
const WorkspacesPage = lazy(() => import("../pages/admin/WorkspacesPage"));
const AIProvidersPage = lazy(() => import("../pages/admin/AIProvidersPage"));
const AIProfilesPage = lazy(() => import("../pages/admin/AIProfilesPage"));
const ApprovalsPage = lazy(() => import("../pages/admin/ApprovalsPage"));
const RolesPermissionsPage = lazy(() => import("../pages/admin/RolesPermissionsPage"));
const AdminSecurityPage = lazy(() => import("../pages/admin/AdminSecurityPage"));
const SystemOperationsPage = lazy(() => import("../pages/admin/SystemOperationsPage"));
const AIOperationsPage = lazy(() => import("../pages/admin/AIOperationsPage"));
const AIEvaluationPage = lazy(() => import("../pages/admin/AIEvaluationPage"));
const KnowledgeManagementPage = lazy(() => import("../pages/admin/KnowledgeManagementPage"));
const DiagnosticsPage = lazy(() => import("../pages/admin/DiagnosticsPage"));
const PageManagementPage = lazy(() => import("../pages/admin/PageManagementPage"));
const AdminDesignSystemPage = lazy(() => import("../pages/admin/AdminDesignSystemPage"));
const FeatureManagementPage = lazy(() => import("../pages/admin/FeatureManagementPage"));
const RequestsPage = lazy(() => import("../pages/admin/RequestsPage"));
const AuditLogsPage = lazy(() => import("../pages/admin/AuditLogsPage"));

function AdminAccessRoute() {
  return (
    <ProtectedRoute>
      <MasterAdminRoute>
        <Outlet />
      </MasterAdminRoute>
    </ProtectedRoute>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/chat" element={<ChatPage />} />

      <Route path="/admin" element={<AdminAccessRoute />}>
        <Route element={<AdminLayout />}>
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
      </Route>

      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
