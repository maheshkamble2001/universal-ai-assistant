import { lazy } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AdminLayout } from "../features/admin-shell/layout";
import ProtectedRoute from "./ProtectedRoute";
import MasterAdminRoute from "./MasterAdminRoute";
import { NotFoundScreen } from "../components/common/AppFeedback";

const Login = lazy(() => import("../features/auth"));
const PasswordLoginPage = lazy(() => import("../features/auth/components/LoginPage.jsx").then((module) => ({ default: module.PasswordLoginPage })));
const SignInMethodSelectionPage = lazy(() => import("../features/auth/components/LoginPage.jsx").then((module) => ({ default: module.SignInMethodSelectionPage })));
const SignInMethodsPage = lazy(() => import("../features/auth/components/LoginPage.jsx").then((module) => ({ default: module.SignInMethodsPage })));
const SignupPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupPage })));
const SignupMethodPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupMethodPage })));
const SignupEmailDetailsPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupEmailDetailsPage })));
const SignupEmailPasswordPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupEmailPasswordPage })));
const SignupEmailPreferencesPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupEmailPreferencesPage })));
const SignupEmailReviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupEmailReviewPage })));
const SignupEmailCompletionPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupEmailCompletionPage })));
const SignupGoogleEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupGoogleEntryPage })));
const SignupGoogleAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupGoogleAuthorizationPreviewPage })));
const SignupGoogleCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupGoogleCompletePreviewPage })));
const SignupMicrosoftEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupMicrosoftEntryPage })));
const SignupMicrosoftAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupMicrosoftAuthorizationPreviewPage })));
const SignupMicrosoftCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupMicrosoftCompletePreviewPage })));
const SignupAppleEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupAppleEntryPage })));
const SignupAppleAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupAppleAuthorizationPreviewPage })));
const SignupAppleCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupAppleCompletePreviewPage })));
const SignupGitHubEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupGitHubEntryPage })));
const SignupGitHubAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupGitHubAuthorizationPreviewPage })));
const SignupGitHubCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupGitHubCompletePreviewPage })));
const SignupFacebookEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupFacebookEntryPage })));
const SignupFacebookAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupFacebookAuthorizationPreviewPage })));
const SignupFacebookCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupFacebookCompletePreviewPage })));
const SignupLinkedInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupLinkedInEntryPage })));
const SignupLinkedInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupLinkedInAuthorizationPreviewPage })));
const SignupLinkedInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SignupLinkedInCompletePreviewPage })));
const ForgotPasswordPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.ForgotPasswordPage })));
const PasswordRecoverySentPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PasswordRecoverySentPage })));
const ResetPasswordPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.VerifyEmailPage })));
const AlternativeSignInPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.AlternativeSignInPage })));
const EmailOtpEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.EmailOtpEntryPage })));
const EmailOtpVerificationPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.EmailOtpVerificationPage })));
const EmailOtpCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.EmailOtpCompletePreviewPage })));
const PasskeyEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PasskeyEntryPage })));
const PasskeyVerificationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PasskeyVerificationPreviewPage })));
const PasskeyCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PasskeyCompletePreviewPage })));
const SecurityKeyEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SecurityKeyEntryPage })));
const SecurityKeyVerificationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SecurityKeyVerificationPreviewPage })));
const SecurityKeyCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.SecurityKeyCompletePreviewPage })));
const GoogleSignInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.GoogleSignInEntryPage })));
const GoogleSignInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.GoogleSignInAuthorizationPreviewPage })));
const GoogleSignInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.GoogleSignInCompletePreviewPage })));
const MicrosoftSignInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.MicrosoftSignInEntryPage })));
const MicrosoftSignInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.MicrosoftSignInAuthorizationPreviewPage })));
const MicrosoftSignInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.MicrosoftSignInCompletePreviewPage })));
const AppleSignInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.AppleSignInEntryPage })));
const AppleSignInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.AppleSignInAuthorizationPreviewPage })));
const AppleSignInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.AppleSignInCompletePreviewPage })));
const GitHubSignInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.GitHubSignInEntryPage })));
const GitHubSignInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.GitHubSignInAuthorizationPreviewPage })));
const GitHubSignInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.GitHubSignInCompletePreviewPage })));
const FacebookSignInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.FacebookSignInEntryPage })));
const FacebookSignInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.FacebookSignInAuthorizationPreviewPage })));
const FacebookSignInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.FacebookSignInCompletePreviewPage })));
const LinkedInSignInEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.LinkedInSignInEntryPage })));
const LinkedInSignInAuthorizationPreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.LinkedInSignInAuthorizationPreviewPage })));
const LinkedInSignInCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.LinkedInSignInCompletePreviewPage })));
const PhoneOtpEntryPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PhoneOtpEntryPage })));
const PhoneOtpVerificationPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PhoneOtpVerificationPage })));
const PhoneOtpCompletePreviewPage = lazy(() => import("../features/auth/components/AuthFlowPages.jsx").then((module) => ({ default: module.PhoneOtpCompletePreviewPage })));
const ChatPage = lazy(() => import("../features/chat"));
const StorageManagementPage = lazy(() => import("../features/storage/pages/StorageManagementPage.jsx"));
const AdminDashboard = lazy(() => import("../features/admin-shell/dashboard"));
const WorkflowManagementPage = lazy(() => import("../features/admin-shell/pages/WorkflowManagementPage"));
const AdminNavigationExplorerPage = lazy(() => import("../features/admin-shell/pages/AdminNavigationExplorerPage"));
const AIIoManagementPage = lazy(() => import("../features/admin-shell/pages/AIIoManagementPage"));
const AetherManagementCataloguePage = lazy(() => import("../features/admin-shell/pages/AetherManagementCataloguePage"));
const AetherManagementDetailPage = lazy(() => import("../features/admin-shell/pages/AetherManagementDetailPage"));
const UsersPage = lazy(() => import("../features/users"));
const WorkspacesPage = lazy(() => import("../features/workspaces"));
const HumanActivityManagementPage = lazy(() => import("../features/human-activity"));
const CollectionCategoriesPage = lazy(() => import("../features/human-activity/pages/CollectionCategoriesPage"));
const TaskManagementPage = lazy(() => import("../features/human-activity/pages/TaskManagementPage"));
const TaskManagementHomePage = lazy(() => import("../features/human-activity/pages/TaskManagementHomePage"));
const TaskAIWorkspacePage = lazy(() => import("../features/human-activity/pages/TaskAIWorkspacePage"));
const TaskResourceCatalogPage = lazy(() => import("../features/human-activity/pages/TaskResourceCatalogPage"));
const ClassificationManagementPage = lazy(() => import("../features/human-activity/pages/ClassificationManagementPage"));
const ProfessionManagementPage = lazy(() => import("../features/human-activity/pages/ProfessionManagementPage"));
const ClassificationCollectionManagementPage = lazy(() => import("../features/human-activity/pages/ClassificationCollectionManagementPage"));
const ClassificationTypeManagementPage = lazy(() => import("../features/human-activity/pages/ClassificationTypeManagementPage"));
const ClassificationTypeGenerationPage = lazy(() => import("../features/human-activity/pages/ClassificationTypeGenerationPage"));
const TaskAIAutonomySettingsPage = lazy(() => import("../features/human-activity/pages/TaskAIAutonomySettingsPage"));
const ProviderSetupsPage = lazy(() => import("../features/provider-setups/pages/ProviderSetupsPage"));
const AIProfilesPage = lazy(() => import("../features/ai-profiles"));
const ApprovalsPage = lazy(() => import("../features/approvals"));
const ResourceCollectionRequestsPage = lazy(() => import("../features/approvals/pages/ResourceCollectionRequestsPage.jsx"));
const RolesPermissionsPage = lazy(() => import("../features/roles-permissions"));
const AdminSecurityPage = lazy(() => import("../features/security"));
const EncryptionManagerPage = lazy(() => import("../features/security/pages/EncryptionManagerPage"));
const RedisManagerPage = lazy(() => import("../features/security/pages/RedisManagerPage"));
const SystemOperationsPage = lazy(() => import("../features/system-operations"));
const AIOperationsPage = lazy(() => import("../features/ai-operations"));
const AIActivityManagementPage = lazy(() => import("../features/ai-operations/pages/AIActivityManagementPage"));
const AIEvaluationPage = lazy(() => import("../features/evaluation"));
const KnowledgeManagementPage = lazy(() => import("../features/knowledge"));
const DiagnosticsPage = lazy(() => import("../features/diagnostics"));
const PageManagementPage = lazy(() => import("../features/page-management"));
const AdminDesignSystemPage = lazy(() => import("../features/design-system"));
const AdminSettingsPage = lazy(() => import("../features/admin-settings"));
const SettingsLayout = lazy(() => import("../features/admin-settings/components/SettingsLayout"));
const FeatureManagementPage = lazy(() => import("../features/feature-catalogue"));
const RequestsPage = lazy(() => import("../features/requests"));
const AuditLogsPage = lazy(() => import("../features/audit-logs"));
const UserSettingsPage = lazy(() => import("../features/user-settings/pages/UserSettingsPage"));
const ManagementUtilitiesPage = lazy(() => import("../features/management-utilities/pages/ManagementUtilitiesPage"));
const ProviderManagementPage = lazy(() => import("../features/provider-management/pages/ProviderManagementPage"));
const DatabaseManagementPage = lazy(() => import("../features/database-management/pages/DatabaseManagementPage"));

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
      <Route path="/login/continue" element={<SignInMethodSelectionPage />} />
      <Route path="/login/password" element={<PasswordLoginPage />} />
      <Route path="/login/methods" element={<SignInMethodsPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/signup/:method" element={<SignupMethodPage />} />
      <Route path="/signup/email/details" element={<SignupEmailDetailsPage />} />
      <Route path="/signup/email/password" element={<SignupEmailPasswordPage />} />
      <Route path="/signup/email/preferences" element={<SignupEmailPreferencesPage />} />
      <Route path="/signup/email/review" element={<SignupEmailReviewPage />} />
      <Route path="/signup/email/complete" element={<SignupEmailCompletionPage />} />
      <Route path="/signup/google" element={<SignupGoogleEntryPage />} />
      <Route path="/signup/google/authorize" element={<SignupGoogleAuthorizationPreviewPage />} />
      <Route path="/signup/google/complete" element={<SignupGoogleCompletePreviewPage />} />
      <Route path="/signup/microsoft" element={<SignupMicrosoftEntryPage />} />
      <Route path="/signup/microsoft/authorize" element={<SignupMicrosoftAuthorizationPreviewPage />} />
      <Route path="/signup/microsoft/complete" element={<SignupMicrosoftCompletePreviewPage />} />
      <Route path="/signup/apple" element={<SignupAppleEntryPage />} />
      <Route path="/signup/apple/authorize" element={<SignupAppleAuthorizationPreviewPage />} />
      <Route path="/signup/apple/complete" element={<SignupAppleCompletePreviewPage />} />
      <Route path="/signup/github" element={<SignupGitHubEntryPage />} />
      <Route path="/signup/github/authorize" element={<SignupGitHubAuthorizationPreviewPage />} />
      <Route path="/signup/github/complete" element={<SignupGitHubCompletePreviewPage />} />
      <Route path="/signup/facebook" element={<SignupFacebookEntryPage />} />
      <Route path="/signup/facebook/authorize" element={<SignupFacebookAuthorizationPreviewPage />} />
      <Route path="/signup/facebook/complete" element={<SignupFacebookCompletePreviewPage />} />
      <Route path="/signup/linkedin" element={<SignupLinkedInEntryPage />} />
      <Route path="/signup/linkedin/authorize" element={<SignupLinkedInAuthorizationPreviewPage />} />
      <Route path="/signup/linkedin/complete" element={<SignupLinkedInCompletePreviewPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/forgot-password/check-email" element={<PasswordRecoverySentPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/sign-in/email-otp" element={<EmailOtpEntryPage />} />
      <Route path="/sign-in/email-otp/verify" element={<EmailOtpVerificationPage />} />
      <Route path="/sign-in/email-otp/complete" element={<EmailOtpCompletePreviewPage />} />
      <Route path="/sign-in/passkey" element={<PasskeyEntryPage />} />
      <Route path="/sign-in/passkey/verify" element={<PasskeyVerificationPreviewPage />} />
      <Route path="/sign-in/passkey/complete" element={<PasskeyCompletePreviewPage />} />
      <Route path="/sign-in/security-key" element={<SecurityKeyEntryPage />} />
      <Route path="/sign-in/security-key/verify" element={<SecurityKeyVerificationPreviewPage />} />
      <Route path="/sign-in/security-key/complete" element={<SecurityKeyCompletePreviewPage />} />
      <Route path="/sign-in/google" element={<GoogleSignInEntryPage />} />
      <Route path="/sign-in/google/authorize" element={<GoogleSignInAuthorizationPreviewPage />} />
      <Route path="/sign-in/google/complete" element={<GoogleSignInCompletePreviewPage />} />
      <Route path="/sign-in/microsoft" element={<MicrosoftSignInEntryPage />} />
      <Route path="/sign-in/microsoft/authorize" element={<MicrosoftSignInAuthorizationPreviewPage />} />
      <Route path="/sign-in/microsoft/complete" element={<MicrosoftSignInCompletePreviewPage />} />
      <Route path="/sign-in/apple" element={<AppleSignInEntryPage />} />
      <Route path="/sign-in/apple/authorize" element={<AppleSignInAuthorizationPreviewPage />} />
      <Route path="/sign-in/apple/complete" element={<AppleSignInCompletePreviewPage />} />
      <Route path="/sign-in/github" element={<GitHubSignInEntryPage />} />
      <Route path="/sign-in/github/authorize" element={<GitHubSignInAuthorizationPreviewPage />} />
      <Route path="/sign-in/github/complete" element={<GitHubSignInCompletePreviewPage />} />
      <Route path="/sign-in/facebook" element={<FacebookSignInEntryPage />} />
      <Route path="/sign-in/facebook/authorize" element={<FacebookSignInAuthorizationPreviewPage />} />
      <Route path="/sign-in/facebook/complete" element={<FacebookSignInCompletePreviewPage />} />
      <Route path="/sign-in/linkedin" element={<LinkedInSignInEntryPage />} />
      <Route path="/sign-in/linkedin/authorize" element={<LinkedInSignInAuthorizationPreviewPage />} />
      <Route path="/sign-in/linkedin/complete" element={<LinkedInSignInCompletePreviewPage />} />
      <Route path="/sign-in/phone-otp" element={<PhoneOtpEntryPage />} />
      <Route path="/sign-in/phone-otp/verify" element={<PhoneOtpVerificationPage />} />
      <Route path="/sign-in/phone-otp/complete" element={<PhoneOtpCompletePreviewPage />} />
      <Route path="/sign-in/:method" element={<AlternativeSignInPage />} />
      <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
      <Route path="/storage" element={<ProtectedRoute><StorageManagementPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><UserSettingsPage /></ProtectedRoute>} />
      <Route path="/settings/ai-autonomy" element={<ProtectedRoute><TaskAIAutonomySettingsPage /></ProtectedRoute>} />
      <Route path="/providers" element={<Navigate to="/admin/provider-management/providers" replace />} />

      <Route path="/admin" element={<AdminAccessRoute />}>
        <Route element={<SettingsLayout />}>
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="workflow-management" element={<WorkflowManagementPage />} />
          <Route path="navigation-explorer" element={<AdminNavigationExplorerPage />} />
          <Route path="ai-io-management" element={<AIIoManagementPage />} />
          <Route path="aether-management" element={<AetherManagementCataloguePage />} />
          <Route path="aether-management/:managementId" element={<AetherManagementDetailPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="workspaces" element={<WorkspacesPage />} />
          <Route path="human-activity" element={<HumanActivityManagementPage />} />
          <Route path="human-activity/tasks" element={<TaskManagementHomePage />} />
          <Route path="human-activity/task-ai/:section" element={<TaskAIWorkspacePage />} />
          <Route path="human-activity/resources/:resourceType" element={<TaskResourceCatalogPage />} />
          <Route path="human-activity/classifications" element={<ClassificationManagementPage />} />
          <Route path="human-activity/professions" element={<ProfessionManagementPage />} />
          <Route path="human-activity/role" element={<ClassificationCollectionManagementPage managementKey="role" />} />
          <Route path="human-activity/designation" element={<ClassificationCollectionManagementPage managementKey="designation" />} />
          <Route path="human-activity/skill" element={<ClassificationCollectionManagementPage managementKey="skill" />} />
          <Route path="human-activity/expertise" element={<ClassificationCollectionManagementPage managementKey="expertise" />} />
          <Route path="human-activity/category" element={<ClassificationCollectionManagementPage managementKey="category" />} />
          <Route path="human-activity/responsibility" element={<ClassificationCollectionManagementPage managementKey="responsibility" />} />
          <Route path="human-activity/department" element={<ClassificationCollectionManagementPage managementKey="department" />} />
          <Route path="human-activity/business" element={<ClassificationCollectionManagementPage managementKey="business" />} />
          <Route path="human-activity/industry" element={<ClassificationCollectionManagementPage managementKey="industry" />} />
          <Route path="human-activity/requirement" element={<ClassificationCollectionManagementPage managementKey="requirement" />} />
          <Route path="human-activity/goal" element={<ClassificationCollectionManagementPage managementKey="goal" />} />
          <Route path="human-activity/objective" element={<ClassificationCollectionManagementPage managementKey="objective" />} />
          <Route path="human-activity/project" element={<ClassificationCollectionManagementPage managementKey="project" />} />
          <Route path="human-activity/client" element={<ClassificationCollectionManagementPage managementKey="client" />} />
          <Route path="human-activity/process" element={<ClassificationCollectionManagementPage managementKey="process" />} />
          <Route path="human-activity/workflow" element={<ClassificationCollectionManagementPage managementKey="workflow" />} />
          <Route path="human-activity/location" element={<ClassificationCollectionManagementPage managementKey="location" />} />
          <Route path="human-activity/resource" element={<ClassificationCollectionManagementPage managementKey="resource" />} />
          <Route path="human-activity/tool" element={<ClassificationCollectionManagementPage managementKey="tool" />} />
          <Route path="human-activity/classification-types" element={<ClassificationTypeManagementPage />} />
          <Route path="human-activity/classification-types/generate" element={<ClassificationTypeGenerationPage />} />
          <Route path="human-activity/collections/:collectionId" element={<CollectionCategoriesPage />} />
          <Route path="human-activity/collections/:collectionId/tasks" element={<TaskManagementPage />} />
          <Route path="human-activity/ai-autonomy" element={<TaskAIAutonomySettingsPage />} />
          <Route path="provider-management" element={<ProviderManagementPage />} />
          <Route path="provider-management/:moduleId" element={<ProviderManagementPage />} />
          <Route path="ai-providers" element={<Navigate to="/admin/provider-management/providers" replace />} />
          <Route path="provider-setups" element={<ProviderSetupsPage />} />
          <Route path="databases" element={<DatabaseManagementPage />} />
          <Route path="databases/inventory" element={<DatabaseManagementPage />} />
          <Route path="databases/storage" element={<DatabaseManagementPage />} />
          <Route path="databases/performance" element={<DatabaseManagementPage />} />
          <Route path="databases/migration" element={<DatabaseManagementPage />} />
          <Route path="databases/migration-history" element={<DatabaseManagementPage />} />
          <Route path="ai-profiles" element={<AIProfilesPage />} />
          <Route path="approvals" element={<ApprovalsPage />} />
          <Route path="human-activity/resource-collection" element={<ResourceCollectionRequestsPage />} />
          <Route path="roles" element={<RolesPermissionsPage />} />
          <Route path="security" element={<AdminSecurityPage />} />
          <Route path="security/encryption" element={<EncryptionManagerPage />} />
          <Route path="security/redis" element={<RedisManagerPage />} />
          <Route path="system-operations" element={<SystemOperationsPage />} />
          <Route path="ai-operations" element={<AIOperationsPage />} />
          <Route path="activity-management" element={<AIActivityManagementPage />} />
          <Route path="ai-activity" element={<Navigate to="/admin/activity-management" replace />} />
          <Route path="management-utilities" element={<ManagementUtilitiesPage />} />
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

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  );
}
