/**
 * Explicit ownership of Aether project capabilities.
 *
 * Ownership describes who owns the capability/workflow, not which experience
 * renders its UI. AETHER_AI and MASTER_ADMIN keep independent design systems,
 * navigation and workflow presentation. SHARED means a real cross-boundary
 * capability/contract that both experiences depend on; it never implies a
 * shared screen or merged user journey.
 */
export const AETHER_EXPERIENCE_OWNERS = Object.freeze({
  AETHER_AI: "AETHER_AI",
  MASTER_ADMIN: "MASTER_ADMIN",
  SHARED: "SHARED",
});

export const AETHER_WORKFLOW_OWNERSHIP = Object.freeze({
  "chat-assistant": "AETHER_AI",
  "task-intake": "AETHER_AI",
  "task-generation": "AETHER_AI",
  "task-analysis-decomposition": "AETHER_AI",
  "execution-planning": "AETHER_AI",
  "resource-discovery": "AETHER_AI",
  "resource-resolution": "AETHER_AI",
  "resource-collection": "SHARED",
  "task-execution": "AETHER_AI",
  "ability-routing": "AETHER_AI",
  "optional-abilities": "AETHER_AI",
  "output-quality": "AETHER_AI",
  "execution-verification": "AETHER_AI",
  "result-delivery": "AETHER_AI",
  "execution-learning": "AETHER_AI",
  "self-improvement": "SHARED",
  "task-dependencies-queue": "AETHER_AI",
  "execution-prompts-history": "SHARED",
  "provider-model-lifecycle": "MASTER_ADMIN",
  "knowledge-acquisition": "AETHER_AI",
  "classification-management": "MASTER_ADMIN",
  "ai-profile-configuration": "MASTER_ADMIN",
  "ai-operations-monitoring": "MASTER_ADMIN",
  "ai-evaluation": "SHARED",
  "identity-access": "SHARED",
  "approval-governance": "MASTER_ADMIN",
  "audit-activity": "MASTER_ADMIN",
  "storage-file-attachments": "SHARED",
  "notifications": "MASTER_ADMIN",
  "database-operations": "MASTER_ADMIN",
  "knowledge-store": "SHARED",
  "idea-generation": "AETHER_AI",
  "problem-solving": "AETHER_AI",
  "research": "AETHER_AI",
  "critical-thinking": "AETHER_AI",
  "goal-planning": "AETHER_AI",
  "progress-tracking": "AETHER_AI",
  "communication": "AETHER_AI",
  "tool-usage": "AETHER_AI",
  "content-creation": "AETHER_AI",
  "software-development": "SHARED",
  "professional-capabilities": "AETHER_AI",
  "advanced-aether": "SHARED",
  "security-management": "MASTER_ADMIN",
  "diagnostics": "MASTER_ADMIN",
  "system-monitoring": "MASTER_ADMIN",
  "provider-setup": "MASTER_ADMIN",
  "admin-settings": "MASTER_ADMIN",
  "page-navigation-management": "MASTER_ADMIN",
  "feature-management": "MASTER_ADMIN",
  "plugin-integration": "MASTER_ADMIN",
  "workflow-automation": "MASTER_ADMIN",
  "file-processing": "AETHER_AI",
});

export const getAetherWorkflowOwner = (workflowId) =>
  AETHER_WORKFLOW_OWNERSHIP[workflowId] || null;
