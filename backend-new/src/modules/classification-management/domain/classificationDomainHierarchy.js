export const CLASSIFICATION_DOMAINS = Object.freeze({
  personal: {
    label: "Personal",
    description: "Personal life, self-development, household, wellbeing, learning, personal goals and daily responsibilities.",
    scope: "Generate personal-life records only: self-development, learning, household and family activity concepts, wellbeing routines, personal goals, budgeting concepts, personal projects and daily-life execution. Do not generate private facts, medical diagnoses, financial account details, real names or addresses.",
    qualityRules: ["Use practical personal-life terminology.", "Do not assume sensitive personal attributes.", "Do not invent private people, addresses, medical details, account data or credentials.", "Keep records reusable across different people and cultures."],
  },
  professional: {
    label: "Professional",
    description: "Career, occupations, organizations, business work, projects, clients, capabilities and professional execution.",
    scope: "Generate professional-domain records only: occupations, roles, designations, skills, expertise, organizations, industries, business models, clients, responsibilities, professional goals, projects, requirements, processes, workflows, resources and tools. Include different sectors and employment models; do not restrict records to IT.",
    qualityRules: ["Use globally recognized professional terminology.", "Distinguish profession, role, designation, skill and expertise.", "Do not invent real companies, clients, people, private contact details or credentials.", "Keep records reusable across industries and organization sizes."],
  },
  it: {
    label: "IT",
    description: "Information technology, software engineering, infrastructure, cloud, data, AI, cybersecurity and IT operations.",
    scope: "Generate IT-domain records only: software engineering, IT services, cloud, DevOps, cybersecurity, data engineering, AI/ML, QA, networking, databases, enterprise applications and IT support. Include globally relevant enterprise and startup contexts; exclude unrelated non-IT domains.",
    qualityRules: ["Generate authentic IT-related records using recognized terminology.", "Use accurate current technology and product names.", "Distinguish concepts, skills, roles, tools, processes and job titles.", "Do not invent companies, people, addresses, credentials, standards or vendor capabilities."],
  },
});

const PARENT_MANAGEMENTS = Object.freeze({
  personal: {
    profession: [], role: ["profession"], designation: ["role"], skill: ["profession", "role"], expertise: ["skill"],
    category: [], responsibility: ["role", "category"], department: ["business"], business: ["industry"], industry: [],
    requirement: ["goal", "project"], goal: [], objective: ["goal"], project: ["goal", "objective"], client: ["business"],
    process: ["responsibility", "category"], workflow: ["process"], location: ["project"], resource: ["project", "process"], tool: ["skill", "process"],
  },
  professional: {
    profession: ["industry"], role: ["profession"], designation: ["role"], skill: ["profession", "role"], expertise: ["skill"],
    category: ["industry", "department"], responsibility: ["role", "department"], department: ["business"], business: ["industry"], industry: [],
    requirement: ["project", "goal"], goal: ["business", "project"], objective: ["goal"], project: ["business", "client"], client: ["business"],
    process: ["department"], workflow: ["process"], location: ["department", "project"], resource: ["project", "department"], tool: ["process", "department"],
  },
  it: {
    profession: ["industry"], role: ["profession"], designation: ["role"], skill: ["profession", "role"], expertise: ["skill"],
    category: ["industry", "department"], responsibility: ["role", "department"], department: ["business"], business: ["industry"], industry: [],
    requirement: ["project", "goal"], goal: ["business", "project"], objective: ["goal"], project: ["business", "client"], client: ["business"],
    process: ["department"], workflow: ["process"], location: ["department", "project"], resource: ["project", "department"], tool: ["process", "department"],
  },
});

export function normalizeClassificationDomain(value = "it") {
  const key = String(value || "it").trim().toLowerCase();
  return Object.hasOwn(CLASSIFICATION_DOMAINS, key) ? key : null;
}

export function getClassificationDomainContext(domainValue, managementKey) {
  const domainKey = normalizeClassificationDomain(domainValue);
  if (!domainKey) {
    const error = new Error("Domain must be Personal, Professional or IT.");
    error.code = "CLASSIFICATION_DOMAIN_INVALID";
    error.statusCode = 400;
    throw error;
  }
  const domain = CLASSIFICATION_DOMAINS[domainKey];
  const parentManagementKeys = PARENT_MANAGEMENTS[domainKey][managementKey] || [];
  return Object.freeze({
    domainKey,
    domainLabel: domain.label,
    domainDescription: domain.description,
    generationScope: domain.scope,
    qualityRules: domain.qualityRules,
    parentManagementKeys,
  });
}
