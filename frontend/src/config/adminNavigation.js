const planned = (id, label) => ({ id, label, status: "PLANNED" });

export const adminNavigation = [
  { id: "overview", label: "Overview", path: "/admin", icon: "◫", end: true, pageTitle: "Admin Overview", description: "Platform health and administration summary." },
  { id: "admin-settings", label: "Admin Settings", path: "/admin/settings", icon: "⚙", pageTitle: "Admin Settings", description: "Customize layouts, themes, colors and language." },
  {
    id: "users-access", label: "User & Access Management", icon: "♙",
    children: [
      { id: "users", label: "Users", path: "/admin/users", pageTitle: "User Management" },
      { id: "roles", label: "Roles & Permissions", path: "/admin/roles", pageTitle: "Roles & Permissions" },
      { id: "workspaces", label: "Workspaces", path: "/admin/workspaces", pageTitle: "Workspace Management" },
      planned("invitations", "Invitation Management"),
      planned("sessions", "Session Management"),
    ],
  },
  {
    id: "ai-management", label: "AI Management", icon: "✳",
    children: [
      { id: "ai-providers", label: "Providers", path: "/admin/ai-providers", pageTitle: "AI Providers" },
      { id: "ai-profiles", label: "AI Profiles", path: "/admin/ai-profiles", pageTitle: "AI Profiles" },
      planned("ai-models", "Model Catalogue"),
      planned("model-routing", "Model Routing"),
      planned("ai-usage-costs", "Usage & Costs"),
      planned("multi-ai", "Multi-AI Collaboration"),
    ],
  },
  {
    id: "feature-capability", label: "Feature & Capability Management", icon: "◇",
    children: [
      { id: "feature-catalogue", label: "Feature Catalogue", path: "/admin/features", pageTitle: "Feature Catalogue" },
      planned("feature-access", "Feature Access"),
      planned("capability-config", "Capability Configuration"),
      planned("feature-versions", "Feature Versions"),
    ],
  },
  {
    id: "knowledge", label: "Knowledge Management", icon: "▤",
    children: [
      { id: "knowledge-library", label: "Knowledge Library", path: "/admin/knowledge", pageTitle: "Knowledge Library" },
      planned("knowledge-sources", "Knowledge Sources"),
      planned("document-processing", "Document Processing"),
      planned("knowledge-indexing", "Indexing & Embeddings"),
      planned("knowledge-retrieval", "Search & RAG Settings"),
      planned("knowledge-review", "Review & Publishing"),
      planned("knowledge-search", "Published Knowledge Search"),
      planned("grounding-review", "Answer Grounding Review"),
      planned("grounding-history", "Grounding Audit History"),
      planned("grounding-reports", "Grounding Reports"),
      planned("rag-evaluation", "RAG Quality Evaluation"),
      planned("knowledge-versions", "Version History"),
    ],
  },
  {
    id: "security", label: "Security Management", icon: "⚿",
    children: [
      { id: "security-settings", label: "Security Overview", path: "/admin/security", pageTitle: "Security Overview" },
      planned("authentication", "Authentication Policies"),
      planned("api-security", "API Security"),
      planned("threat-monitoring", "Threat Monitoring"),
      planned("active-sessions", "Active Sessions"),
    ],
  },
  {
    id: "approvals", label: "Approval & Request Management", icon: "✓",
    children: [
      { id: "approval-center", label: "Approval Center", path: "/admin/approvals", pageTitle: "Approval Center" },
      { id: "requests", label: "Requests", path: "/admin/requests", pageTitle: "Requests" },
      planned("approval-history", "Approval History"),
      planned("deployment-approvals", "Deployment Approvals"),
    ],
  },
  {
    id: "plugins", label: "Plugin & Integration Management", icon: "⌘",
    children: [
      planned("plugin-marketplace", "Plugin Marketplace"),
      planned("connected-integrations", "Connected Integrations"),
      planned("plugin-permissions", "Plugin Permissions"),
      planned("plugin-validation", "Plugin Validation"),
    ],
  },
  {
    id: "ai-operations", label: "AI Operations Management", icon: "◉",
    children: [
      { id: "ai-operations-center", label: "Operations Center", path: "/admin/ai-operations", pageTitle: "AI Operations Center" },
      planned("ai-queue", "Queue Management"),
      planned("ai-health", "AI Health"),
      planned("ai-performance", "Performance Monitoring"),
    ],
  },
  {
    id: "diagnostics-evaluation", label: "Diagnostics & Evaluation Management", icon: "⌕",
    children: [
      { id: "diagnostics", label: "Diagnostics", path: "/admin/diagnostics", pageTitle: "Diagnostics" },
      { id: "ai-evaluation", label: "Evaluation Overview", path: "/admin/ai-evaluation", pageTitle: "AI Evaluation & Benchmark" },
      planned("evaluation-datasets", "Evaluation Datasets"),
      planned("evaluation-runs", "Benchmark Runs"),
      planned("evaluation-scenarios", "Test Scenarios"),
      planned("quality-reports", "Quality Reports"),
    ],
  },
  {
    id: "notifications", label: "Notification Management", icon: "♧",
    children: [
      planned("notification-center", "Notification Center"),
      planned("notification-templates", "Templates"),
      planned("notification-delivery", "Delivery & Retry Health"),
      planned("notification-preferences", "Preferences"),
      planned("notification-retention", "Retention Settings"),
    ],
  },
  {
    id: "dependencies", label: "Dependency Intelligence", icon: "⌘",
    children: [
      planned("dependency-inventory", "Dependency Inventory"),
      planned("dependency-vulnerabilities", "Vulnerability Monitoring"),
      planned("dependency-updates", "Update Recommendations"),
    ],
  },
  {
    id: "backup-recovery", label: "Backup & Disaster Recovery", icon: "▣",
    children: [
      { id: "system-operations", label: "System Monitoring", path: "/admin/system-operations", pageTitle: "System Monitoring" },
      planned("platform-metrics", "Platform Metrics"),
      planned("runtime-resources", "Runtime Resources"),
      planned("backup-history", "Backup History"),
      planned("restore-management", "Restore Management"),
      planned("recovery-validation", "Recovery Validation"),
      planned("backup-schedules", "Backup Schedules"),
    ],
  },
  {
    id: "audit", label: "Audit & Activity Management", icon: "≡",
    children: [
      { id: "audit-logs", label: "Audit Logs", path: "/admin/audit-logs", pageTitle: "Audit Logs" },
      planned("user-activity", "User Activity"),
      planned("admin-activity", "Admin Activity"),
      planned("configuration-history", "Configuration History"),
    ],
  },
  {
    id: "system-config", label: "System Configuration Management", icon: "⚙",
    children: [
      planned("general-settings", "General Settings"),
      planned("language-settings", "Language & Voice"),
      planned("api-settings", "API Configuration"),
      planned("storage-settings", "Storage Configuration"),
    ],
  },
  {
    id: "reports", label: "Reports & Analytics Management", icon: "▥",
    children: [
      planned("usage-reports", "Usage Reports"),
      planned("cost-reports", "Cost Reports"),
      planned("security-reports", "Security Reports"),
      planned("system-reports", "System Health Reports"),
    ],
  },
  {
    id: "page-management", label: "Page & Navigation Management", icon: "▦",
    children: [
      { id: "page-management-catalogue", label: "Page Catalogue", path: "/admin/page-management", pageTitle: "Page Management" },
      { id: "design-system", label: "Admin Design System", path: "/admin/design-system", pageTitle: "Admin Design System" },
      planned("menu-configuration", "Menu & Sub-menu Configuration"),
      planned("page-permissions", "Page Access & Permissions"),
      planned("page-visibility", "Page Visibility & Ordering"),
      planned("page-activity", "Page Activity"),
    ],
  },
];

export function findAdminPage(pathname) {
  for (const section of adminNavigation) {
    if (section.path === pathname) return { ...section, sectionLabel: "Overview" };
    const page = section.children?.find((item) => item.path === pathname);
    if (page) return { ...page, sectionLabel: section.label, sectionId: section.id };
  }
  return { pageTitle: "Administration", label: "Administration", sectionLabel: "Administration" };
}
