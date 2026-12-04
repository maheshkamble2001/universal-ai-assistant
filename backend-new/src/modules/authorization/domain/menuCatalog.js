export const MENU_CATALOG = Object.freeze([
  Object.freeze({ key: "dashboard", label: "Dashboard", path: "/admin", icon: "layout-dashboard", permission: "admin.dashboard.read", order: 10 }),
  Object.freeze({ key: "users", label: "Users", path: "/admin/users", icon: "users", permission: "users.read", order: 20 }),
  Object.freeze({ key: "roles", label: "Roles & Permissions", path: "/admin/roles", icon: "shield-check", permission: "roles.manage", order: 30 }),
  Object.freeze({ key: "ai-providers", label: "AI Providers", path: "/admin/ai/providers", icon: "brain-circuit", permission: "ai.providers.read", order: 40 }),
  Object.freeze({ key: "storage", label: "Data & Storage", path: "/admin/storage", icon: "database", permission: "storage.read", order: 50 }),
  Object.freeze({ key: "audit-logs", label: "Audit Logs", path: "/admin/audit-logs", icon: "file-search", permission: "audit.read", order: 60 }),
  Object.freeze({ key: "settings", label: "Settings", path: "/admin/settings", icon: "settings", permission: "settings.read", order: 70 }),
]);
export function getMenuCatalog() { return MENU_CATALOG.map(item => ({ ...item })); }
