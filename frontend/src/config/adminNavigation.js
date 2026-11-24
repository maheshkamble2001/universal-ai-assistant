export const adminNavigation = [
  {
    id: "overview",
    label: "Overview",
    path: "/admin",
    icon: "◫",
    end: true,
    pageTitle: "Admin Overview",
    description: "Platform health and administration summary.",
  },
  {
    id: "users-access",
    label: "Users & Access",
    icon: "♙",
    children: [
      { id: "users", label: "Users", path: "/admin/users", pageTitle: "User Management" },
      { id: "roles", label: "Roles & Permissions", path: "/admin/roles", pageTitle: "Roles & Permissions" },
      { id: "workspaces", label: "Workspaces", path: "/admin/workspaces", pageTitle: "Workspace Management" },
    ],
  },
  {
    id: "ai-management",
    label: "AI Management",
    icon: "✳",
    children: [
      { id: "ai-providers", label: "Providers", path: "/admin/ai-providers", pageTitle: "AI Providers" },
      { id: "ai-profiles", label: "AI Profiles", path: "/admin/ai-profiles", pageTitle: "AI Profiles" },
      { id: "ai-operations", label: "Operations", path: "/admin/ai-operations", pageTitle: "AI Operations Center" },
      { id: "ai-evaluation", label: "Evaluation", path: "/admin/ai-evaluation", pageTitle: "AI Evaluation & Benchmark" },
    ],
  },
  {
    id: "knowledge",
    label: "Knowledge Management",
    icon: "▤",
    children: [
      { id: "knowledge-library", label: "Knowledge Library", path: "/admin/knowledge", pageTitle: "Knowledge Library" },
    ],
  },
  {
    id: "security",
    label: "Security & Diagnostics",
    icon: "⚿",
    children: [
      { id: "security-settings", label: "Security Settings", path: "/admin/security", pageTitle: "Settings & Security" },
      { id: "diagnostics", label: "Diagnostics", path: "/admin/diagnostics", pageTitle: "Debugging & Diagnostics" },
    ],
  },
  {
    id: "approvals",
    label: "Approvals & Requests",
    icon: "✓",
    children: [
      { id: "approval-center", label: "Approval Center", path: "/admin/approvals", pageTitle: "Approval Center" },
      { id: "feature-catalogue", label: "Feature Catalogue", path: "/admin/features", pageTitle: "Feature Management" },
      { id: "requests", label: "Requests", path: "/admin/requests", pageTitle: "Requests" },
    ],
  },
  {
    id: "system",
    label: "System & Monitoring",
    icon: "▦",
    children: [
      { id: "system-operations", label: "System Operations", path: "/admin/system-operations", pageTitle: "Monitoring & Reports" },
      { id: "audit-logs", label: "Audit Logs", path: "/admin/audit-logs", pageTitle: "Audit Logs" },
      { id: "page-management", label: "Page Management", path: "/admin/page-management", pageTitle: "Page Management" },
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
