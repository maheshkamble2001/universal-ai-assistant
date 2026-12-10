const MODULES = [
  ["dashboard", "Provider Dashboard", "Overview of provider inventory, lifecycle and operational status.", "foundation"],
  ["registry", "Provider Registry", "Central catalogue of providers, metadata, categories and lifecycle records.", "existing"],
  ["discovery", "AI Provider Discovery", "AI-assisted discovery and generation of provider proposals for review.", "existing"],
  ["manual-add", "Manual Provider Management", "User-created provider records, edits and imports.", "existing"],
  ["categories", "Provider Categories", "Manage provider types such as direct, inference, cloud, local and gateway.", "foundation"],
  ["models", "Provider Models", "Discover, add and maintain provider model metadata and capabilities.", "existing"],
  ["sdk", "SDK Management", "Track SDK packages, versions, installation and compatibility.", "planned"],
  ["api-configuration", "API Configuration", "Manage base URLs, endpoints, authentication schemes and request settings.", "planned"],
  ["credentials", "Credentials Management", "Securely manage provider credentials, encryption metadata and rotation.", "planned"],
  ["adapters", "Adapter Management", "Register provider-specific runtime adapters behind provider-neutral contracts.", "planned"],
  ["setup", "Provider Setup Management", "Manage setup scans, setup requirements and setup history.", "existing"],
  ["testing", "Provider Testing", "Run connection, authentication, model-response and diagnostics tests.", "planned"],
  ["health", "Provider Health", "Track availability, latency, errors, quotas and health history.", "planned"],
  ["versions", "Provider Versions", "Track provider API, SDK and integration versions and compatibility.", "existing"],
  ["activation", "Provider Activation", "Control provider availability and protected activation lifecycle.", "planned"],
  ["audit", "Provider Activity & Audit", "Review who changed provider records, configurations and lifecycle states.", "planned"],
];

export const PROVIDER_MANAGEMENT_MODULES = Object.freeze(
  MODULES.map(([id, name, description, implementationStatus], order) =>
    Object.freeze({ id, name, description, implementationStatus, order: order + 1 }),
  ),
);

export function getProviderManagementModule(moduleId) {
  return PROVIDER_MANAGEMENT_MODULES.find((item) => item.id === moduleId) ?? null;
}
