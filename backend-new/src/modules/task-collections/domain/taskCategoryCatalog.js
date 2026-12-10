export const TASK_CATEGORY_CATALOG = Object.freeze([
  { key: "professional", name: "Professional & Office", description: "Office work, operations and professional responsibilities.", examples: ["meetings", "reporting", "administration"] },
  { key: "technical", name: "Technical & Development", description: "Software, engineering, IT and technical work.", examples: ["development", "testing", "bug-fixing", "deployment"] },
  { key: "business", name: "Business & Management", description: "Business operations, strategy, sales and management.", examples: ["planning", "sales", "marketing", "operations"] },
  { key: "education", name: "Education & Learning", description: "Study, teaching, training and skill development.", examples: ["coursework", "lesson-planning", "practice"] },
  { key: "research", name: "Research & Analysis", description: "Investigation, evaluation and analytical work.", examples: ["market-research", "data-analysis", "experiments"] },
  { key: "finance", name: "Finance & Accounting", description: "Budgeting, bookkeeping and financial administration.", examples: ["budgeting", "invoicing", "reconciliation"] },
  { key: "marketing-sales", name: "Marketing & Sales", description: "Customer acquisition, campaigns and sales activities.", examples: ["campaigns", "lead-generation", "follow-ups"] },
  { key: "customer-support", name: "Customer Support", description: "Customer service, issue handling and support operations.", examples: ["tickets", "customer-queries", "escalations"] },
  { key: "creative", name: "Creative & Design", description: "Writing, design, media and creative production.", examples: ["design", "content-writing", "video-production"] },
  { key: "legal-admin", name: "Legal & Administrative", description: "Compliance, documentation and formal administration.", examples: ["contracts", "compliance", "documentation"] },
  { key: "personal", name: "Personal & Daily Life", description: "Personal responsibilities and everyday activities.", examples: ["errands", "shopping", "appointments"] },
  { key: "health-fitness", name: "Health & Fitness", description: "Wellbeing, exercise and health-related routines.", examples: ["exercise", "meal-planning", "wellness-routine"] },
  { key: "household", name: "Home & Household", description: "Home maintenance, family and household responsibilities.", examples: ["repairs", "cleaning", "maintenance"] },
  { key: "community", name: "Community & Volunteering", description: "Community service, volunteering and social responsibilities.", examples: ["events", "volunteering", "coordination"] },
  { key: "custom", name: "Custom", description: "User-defined categories for work not covered elsewhere.", examples: [] },
].map(item => Object.freeze({ ...item, examples: Object.freeze(item.examples) })));

const CATEGORY_KEYS = new Set(TASK_CATEGORY_CATALOG.map(item => item.key));

export function getTaskCategory(key) {
  return TASK_CATEGORY_CATALOG.find(item => item.key === key) ?? null;
}

export function isBuiltInTaskCategory(key) {
  return typeof key === "string" && CATEGORY_KEYS.has(key);
}
