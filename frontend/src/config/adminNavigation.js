const planned = (id, label) => ({ id, label, status: "PLANNED" });

export const adminNavigation = [
  { id: "overview", label: "Overview", path: "/admin", icon: "◫", end: true, pageTitle: "Admin Overview", description: "Platform health and administration summary." },
  {
    id: "users-access", label: "User & Access Management", icon: "♙",
    children: [
      { id: "users", label: "Users", path: "/admin/users", pageTitle: "User Management" },
      { id: "roles", label: "Roles & Permissions", path: "/admin/roles", pageTitle: "Roles & Permissions" },
      { id: "workspaces", label: "Workspaces", path: "/admin/workspaces", pageTitle: "Workspace Management" },
      planned("invitations", "Invitation Management"),
      planned("sessions", "Session Management"),
      planned("user-groups", "User Groups"),
      planned("user-activity-management", "User Activity Management"),
      planned("user-support", "User Support"),
    ],
  },
  {
    id: "provider-management", label: "Provider Management", icon: "✧",
    children: [
      { id: "provider-management-dashboard", label: "Dashboard", path: "/admin/provider-management", pageTitle: "Provider Management" },
      { id: "provider-registry-management", label: "Provider Registry", path: "/admin/provider-management/registry", pageTitle: "Provider Registry Management" },
      { id: "provider-ai-discovery", label: "AI Provider Discovery", path: "/admin/provider-management/discovery", pageTitle: "AI Provider Discovery" },
      { id: "provider-manual-add", label: "Manual Provider Add", path: "/admin/provider-management/manual-add", pageTitle: "Manual Provider Management" },
      { id: "provider-categories", label: "Provider Categories", path: "/admin/provider-management/categories", pageTitle: "Provider Categories" },
      { id: "provider-models", label: "Models Management", path: "/admin/provider-management/models", pageTitle: "Provider Models" },
      { id: "provider-sdk", label: "SDK Management", path: "/admin/provider-management/sdk", pageTitle: "SDK Management" },
      { id: "provider-api-config", label: "API Configuration", path: "/admin/provider-management/api-configuration", pageTitle: "API Configuration" },
      { id: "provider-credentials", label: "Credentials Management", path: "/admin/provider-management/credentials", pageTitle: "Provider Credentials" },
      { id: "provider-adapters", label: "Adapter Management", path: "/admin/provider-management/adapters", pageTitle: "Provider Adapters" },
      { id: "provider-setup-management", label: "Setup Management", path: "/admin/provider-management/setup", pageTitle: "Provider Setup" },
      { id: "provider-testing", label: "Provider Testing", path: "/admin/provider-management/testing", pageTitle: "Provider Testing" },
      { id: "provider-health", label: "Provider Health", path: "/admin/provider-management/health", pageTitle: "Provider Health" },
      { id: "provider-versions", label: "Provider Versions", path: "/admin/provider-management/versions", pageTitle: "Provider Versions" },
      { id: "provider-activation", label: "Activation Management", path: "/admin/provider-management/activation", pageTitle: "Provider Activation" },
      { id: "provider-audit", label: "Activity & Audit", path: "/admin/provider-management/audit", pageTitle: "Provider Activity & Audit" },
    ],
  },
  {
    id: "ai-management", label: "AI Management", icon: "✳",
    children: [
      { id: "ai-providers", label: "Providers", path: "/admin/ai-providers", pageTitle: "AI Providers" },
      { id: "provider-setups", label: "Provider Setups", path: "/admin/provider-setups", pageTitle: "Provider Setups" },
      planned("setup-capabilities", "Setup Capabilities"),
      planned("ai-models", "Models Management"),
      planned("setup-diagnostics", "Setup Diagnostics"),
      planned("ai-user-access", "User Access Control"),
      { id: "ai-profiles", label: "AI Profiles", path: "/admin/ai-profiles", pageTitle: "AI Profiles" },
      planned("model-routing", "Model Routing"),
      planned("ai-usage-costs", "Usage & Costs"),
      planned("multi-ai", "Multi-AI Collaboration"),
      planned("ai-agents", "AI Agent Management"),
      planned("prompt-management", "Prompt & Instruction Library"),
      { id: "management-utilities", label: "Management Utilities", path: "/admin/management-utilities", pageTitle: "AI Management Utilities" },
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
      planned("data-quality", "Data Quality"),
      planned("data-import-export", "Data Import & Export"),
      planned("data-lifecycle", "Data Lifecycle"),
    ],
  },
  {
    id: "security", label: "Security Management", icon: "⚿",
    children: [
      { id: "security-settings", label: "Security Overview", path: "/admin/security", pageTitle: "Security Overview" },
      { id: "encryption-manager", label: "Encryption Manager", path: "/admin/security/encryption", pageTitle: "Encryption Manager" },
      { id: "redis-manager", label: "Redis Manager", path: "/admin/security/redis", pageTitle: "Redis Manager" },
      planned("authentication", "Authentication Policies"),
      planned("api-security", "API Security"),
      planned("threat-monitoring", "Threat Monitoring"),
      planned("active-sessions", "Active Sessions"),
      planned("api-key-management", "API Key Management"),
      planned("secrets-management", "Secrets Management"),
      planned("incident-management", "Security Incidents"),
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
      planned("resource-discovery", "Resource Discovery"),
      planned("resource-approval", "Resource Approval"),
      planned("resource-versions", "Resource Versions"),
      planned("api-integrations", "API Integrations"),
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
    id: "database-management", label: "Database Management", icon: "▤",
    children: [
      { id: "database-overview", label: "Overview", path: "/admin/databases", pageTitle: "Database Overview" },
      { id: "database-inventory", label: "Database Inventory", path: "/admin/databases/inventory", pageTitle: "Database Inventory" },
      { id: "database-storage", label: "Storage & Usage", path: "/admin/databases/storage", pageTitle: "Storage & Usage" },
      { id: "database-performance", label: "Performance", path: "/admin/databases/performance", pageTitle: "Database Performance" },
      { id: "database-migration", label: "Data Migration", path: "/admin/databases/migration", pageTitle: "Data Migration" },
      { id: "database-migration-history", label: "Migration History", path: "/admin/databases/migration-history", pageTitle: "Migration History" },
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
      planned("permission-review", "Access Reviews"),
    ],
  },
  {
    id: "workflow-automation", label: "Workflow & Automation Management", icon: "⇄",
    children: [
      planned("workflow-builder", "Workflow Builder"),
      planned("task-management", "Task Management"),
      planned("scheduled-jobs", "Scheduled Jobs"),
      planned("automation-rules", "Automation Rules"),
      planned("task-queue", "Task Queue"),
      planned("execution-history", "Execution History"),
      planned("failed-task-recovery", "Failed Task Recovery"),
    ],
  },
  {
    id: "business-finance", label: "Business & Finance Management", icon: "₹",
    children: [
      planned("subscription-management", "Subscription Management"),
      planned("plan-management", "Free & Pro Plans"),
      planned("usage-quotas", "Usage & Quotas"),
      planned("billing-management", "Billing Management"),
      planned("token-cost-management", "Token & AI Cost Management"),
      planned("revenue-analytics", "Revenue Analytics"),
      planned("license-management", "License Management"),
    ],
  },
  {
    id: "governance-compliance", label: "Governance & Compliance Management", icon: "⚖",
    children: [
      planned("approval-policies", "Approval Policies"),
      planned("compliance-center", "Compliance Center"),
      planned("data-retention-policies", "Data Retention Policies"),
      planned("privacy-policy-management", "Privacy Policies"),
      planned("change-management", "Change Management"),
      planned("release-management", "Version & Release Management"),
    ],
  },
  {
    id: "personal-development", label: "Personal Development Management", icon: "✧",
    children: [
      planned("development-programs", "Development Programs"),
      planned("skills-management", "Skills Management"),
      planned("career-development", "Career Development"),
      planned("health-fitness-programs", "Health & Fitness"),
      planned("finance-learning", "Finance Learning"),
      planned("habits-management", "Habits & Goals"),
    ],
  },
  {
    id: "marketplace-developer-tools", label: "Marketplace & Developer Tools", icon: "⌘",
    children: [
      planned("marketplace-catalogue", "Marketplace Catalogue"),
      planned("micro-products", "Micro Products"),
      planned("developer-toolkit", "Developer Toolkit"),
      planned("code-generators", "Code Generators"),
      planned("api-toolbox", "API Toolbox"),
      planned("free-paid-products", "Free & Pro Products"),
    ],
  },
  {
    id: "desktop-app-management", label: "Desktop Application Management", icon: "▣",
    children: [
      planned("desktop-app-overview", "Desktop App Overview"),
      planned("desktop-builds", "Build Management"),
      planned("desktop-updates", "Update Management"),
      planned("desktop-release-channels", "Release Channels"),
      planned("desktop-device-sessions", "Device Management"),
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
