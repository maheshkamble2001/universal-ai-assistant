import { validateClassificationInput } from "../domain/classificationPolicy.js";
import { getClassificationDomainContext, normalizeClassificationDomain } from "../domain/classificationDomainHierarchy.js";
const DIMENSION_KEY = /^[A-Z][A-Z0-9_]{1,79}$/;
const TYPE_KEY = /^[a-z][a-z0-9_]{1,79}$/;
const STATUSES = new Set(["DRAFT", "ACTIVE", "ARCHIVED"]);
const LEGACY_RECORD_TYPES = Object.freeze({
  profession: "professions", role: "roles", designation: "designations", skill: "skills", expertise: "expertise",
  category: "categories", responsibility: "responsibilities", department: "departments", business: "businesses",
  industry: "industries", requirement: "requirements", goal: "goals", objective: "objectives", project: "projects",
  client: "clients", process: "processes", workflow: "workflows", location: "locations", resource: "resources", tool: "tools",
});
const LEGACY_TYPE_KEYS = new Set([...Object.keys(LEGACY_RECORD_TYPES), ...Object.values(LEGACY_RECORD_TYPES)]);
const ALLOWED_RELATIONSHIP_TARGETS = Object.freeze({
  profession: ["role", "designation", "skill", "expertise", "industry", "department", "category"],
  role: ["profession", "designation", "responsibility", "skill", "department", "process", "tool"],
  designation: ["role", "profession", "department"],
  skill: ["profession", "role", "expertise", "tool"],
  expertise: ["profession", "skill", "industry", "category"],
  category: ["responsibility", "process", "workflow", "industry", "department"],
  responsibility: ["role", "department", "process", "goal", "objective", "skill"],
  department: ["role", "designation", "responsibility", "business", "industry", "process", "tool", "resource"],
  business: ["industry", "department", "client", "project", "process", "resource", "tool", "location"],
  industry: ["profession", "business", "skill", "expertise", "category"],
  requirement: ["goal", "objective", "project", "process", "workflow", "resource", "tool"],
  goal: ["objective", "project", "requirement", "process"],
  objective: ["goal", "project", "requirement", "process", "workflow"],
  project: ["client", "goal", "objective", "requirement", "role", "responsibility", "process", "workflow", "resource", "tool", "location"],
  client: ["business", "project", "requirement", "goal"],
  process: ["role", "responsibility", "department", "workflow", "tool", "resource", "requirement", "objective"],
  workflow: ["process", "role", "responsibility", "tool", "resource", "location", "requirement"],
  location: ["business", "department", "project", "resource", "workflow"],
  resource: ["project", "process", "workflow", "department", "tool", "location"],
  tool: ["skill", "role", "process", "workflow", "project", "resource", "department"],
});

const IT_MANAGEMENT_FLOWS = Object.freeze({
  profession: "Flow: identify IT discipline -> split into specializations -> validate it is an occupation (not a role, skill or title) -> connect only to existing roles, skills, expertise, industries or departments.",
  role: "Flow: identify IT team function -> define ownership and decision scope -> distinguish role from profession/designation -> connect to existing professions, responsibilities, skills, departments and processes.",
  designation: "Flow: identify recognized IT job title -> assign career level/seniority only when inherent in title -> distinguish title from role and profession -> connect to existing roles, professions and departments.",
  skill: "Flow: identify an assessable IT capability -> classify technical/domain/tooling or professional skill -> define observable application -> connect to existing professions, roles, expertise and tools.",
  expertise: "Flow: identify a deep IT specialization -> define its technical boundary and depth -> keep broader than a single skill -> connect to existing skills, professions, industries and categories.",
  category: "Flow: identify an IT work domain -> classify development, infrastructure, security, data, AI, QA or IT operations -> keep separate from a process or task -> connect to existing departments, industries, responsibilities and workflows.",
  responsibility: "Flow: identify an IT accountability -> define expected ownership/outcome -> distinguish from a task or role -> connect to existing roles, departments, processes, goals and skills.",
  department: "Flow: identify an IT organizational function -> define its service boundary -> distinguish team/department from role and business -> connect to existing roles, designations, responsibilities, processes, tools and resources.",
  business: "Flow: identify an IT business model/service line -> define value delivery and customer type -> do not create fake company identities -> connect to existing industries, departments, clients, projects, processes and tools.",
  industry: "Flow: identify an IT sector/subsector -> place it in a technology market taxonomy -> avoid duplicating business models or tools -> connect to existing professions, businesses, skills, expertise and categories.",
  requirement: "Flow: identify a software/IT need -> classify functional, non-functional, security, data, integration or operational -> make it verifiable -> connect to existing goals, objectives, projects, processes, workflows, resources and tools.",
  goal: "Flow: define an IT outcome -> state measurable business/technical impact -> keep broader than an objective -> connect to existing objectives, requirements, projects and processes.",
  objective: "Flow: convert an IT goal into a measurable result -> define metric/target/time boundary where meaningful -> distinguish objective from goal and task -> connect to existing goals, projects, requirements, processes and workflows.",
  project: "Flow: identify a reusable IT project type -> define scope and delivery outcome -> avoid fabricated real project names -> connect to existing clients, goals, objectives, requirements, roles, processes, workflows, resources, tools and locations.",
  client: "Flow: classify an IT client/stakeholder segment -> define engagement context -> never fabricate people or private contact data -> connect to existing business types, projects, requirements and goals.",
  process: "Flow: identify a repeatable IT lifecycle/operations process -> define trigger, owner, controls and outcome -> distinguish process from workflow/task -> connect to existing roles, responsibilities, departments, requirements, objectives, tools and resources.",
  workflow: "Flow: identify an end-to-end IT execution path -> define ordered stages and handoffs -> distinguish workflow from a single process/task -> connect to existing processes, roles, responsibilities, requirements, tools, resources and locations.",
  location: "Flow: identify an IT work or infrastructure location type -> classify office/remote/data center/cloud region/DR -> never invent addresses -> connect to existing businesses, departments, projects, resources and workflows.",
  resource: "Flow: identify an IT delivery/operations resource -> classify people capacity, compute, storage, data, environment, license or capability -> do not generate secrets -> connect to existing projects, processes, workflows, departments, tools and locations.",
  tool: "Flow: identify a real IT tool/platform/technology -> classify its primary use and ecosystem -> use accurate product names and avoid fictional products -> connect to existing skills, roles, processes, workflows, projects, resources and departments."
});
const IT_DOMAIN_GUIDANCE = Object.freeze({
  profession: "IT occupations only: software engineer/developer, frontend/backend/full-stack, mobile, embedded, cloud, DevOps, SRE, cybersecurity, data, AI/ML, QA/test, network, database, systems, IT support, product and IT project roles. Include recognized specializations and avoid generic non-IT occupations.",
  role: "IT team roles and engineering functions such as developer, reviewer, architect, tech lead, SRE, platform engineer, security analyst, QA automation engineer, data engineer, scrum master and IT service desk analyst. Distinguish function from job title and seniority.",
  designation: "IT job titles and career levels from junior to principal, staff, lead, manager, director and architect. Use realistic industry titles and distinguish title from responsibility.",
  skill: "Practical IT technical and professional skills across programming, algorithms, APIs, databases, cloud, DevOps, CI/CD, testing, security, networking, data, AI/ML, architecture, observability, collaboration and agile delivery. Prefer specific assessable skills.",
  expertise: "Deep IT specialization domains such as distributed systems, cloud architecture, application security, LLM engineering, data platforms, enterprise networking, performance engineering and reliability engineering. Keep broader than an individual skill.",
  category: "IT work categories such as application development, infrastructure, cloud operations, cybersecurity, data engineering, AI/ML, quality engineering, IT service management, enterprise architecture and technical support.",
  responsibility: "IT accountabilities such as code quality, system availability, secure delivery, incident response, data integrity, release management, architecture governance, technical documentation and service-level ownership.",
  department: "Technology organization units such as engineering, platform, infrastructure, cloud operations, information security, data, AI, QA, IT operations, enterprise architecture and technical support.",
  business: "IT business models and service lines such as SaaS, PaaS, IaaS, IT consulting, managed services, product engineering, system integration, cybersecurity services and cloud migration. Do not invent real companies.",
  industry: "Technology sectors and IT sub-industries such as software products, IT services, cloud computing, telecom technology, fintech technology, healthtech, cybersecurity, data/AI and enterprise software.",
  requirement: "Software and IT system requirements: functional, non-functional, security, privacy, performance, scalability, availability, compatibility, accessibility, compliance, API, data and operational requirements. Make them testable where possible.",
  goal: "IT outcomes such as reducing incident rates, improving deployment frequency, increasing platform reliability, modernizing legacy systems, improving security posture and reducing cloud costs.",
  objective: "Specific measurable IT delivery objectives with clear outcomes, such as API latency targets, test coverage improvement, migration milestones, vulnerability remediation and deployment automation.",
  project: "Reusable IT project types such as web/mobile application development, cloud migration, ERP/CRM implementation, data platform, AI integration, security assessment, network modernization and DevOps transformation. Never fabricate named real projects.",
  client: "IT client and stakeholder segments such as enterprise, SMB, startup, public sector, internal business unit and technology partner. Do not generate real people, private contact details or fabricated real companies.",
  process: "Repeatable IT engineering and operations processes such as SDLC, code review, CI/CD, change management, incident management, vulnerability management, backup/recovery, release and problem management.",
  workflow: "End-to-end IT workflows such as Git-based pull request review, build-test-deploy pipelines, incident triage/escalation, access provisioning, cloud resource deployment and production release. Keep distinct from individual tasks.",
  location: "IT delivery and infrastructure location types such as office, remote, hybrid, data center, cloud region, colocation facility and disaster recovery site. Never invent real addresses.",
  resource: "IT resources such as engineering capacity, cloud compute, storage, network bandwidth, datasets, test environments, licenses, runbooks, monitoring capacity and security capabilities. Do not invent credentials or secrets.",
  tool: "Real IT tool and technology names grouped by purpose: programming languages, frameworks, IDEs, version control, CI/CD, cloud platforms, containers, orchestration, databases, observability, security, testing, collaboration and AI platforms. Use accurate product names and avoid fictional tools."
});
const MANAGEMENT_RECORD_GUIDANCE = Object.freeze({
  "profession": "Use recognized occupations or professional disciplines; distinguish a profession from a job title, role, skill or employment level.",
  "role": "Describe responsibilities or functions a person performs in a team or organization; do not return professions or seniority titles.",
  "designation": "Use formal job titles, ranks or professional titles; keep these distinct from the work a person performs.",
  "skill": "Use demonstrable abilities that can be learned or assessed; avoid professions, personality traits and broad expertise domains.",
  "expertise": "Use specialist knowledge domains or areas of deep proficiency; avoid individual skills and job titles.",
  "category": "Use broad, mutually distinct groupings for organizing work; avoid individual tasks and role names.",
  "responsibility": "Describe accountable duties or areas of ownership; phrase each as a responsibility, not a process step or job title.",
  "department": "Use organizational functions or units commonly found across organizations; avoid specific employee names or teams.",
  "business": "Use business models, enterprise types or forms of commercial activity; distinguish these from industries and departments.",
  "industry": "Use economic sectors or industry domains; do not return occupations, company names or business models.",
  "requirement": "Use needs, conditions, constraints or acceptance requirements that work must satisfy; make each independently understandable.",
  "goal": "Use meaningful desired outcomes at a broad level; avoid implementation steps and overly narrow measurable targets.",
  "objective": "Use specific, actionable outcomes that contribute to goals; distinguish objectives from activities and projects.",
  "project": "Use reusable project types or project classifications, not invented named projects or individual client engagements.",
  "client": "Use client or stakeholder categories and relationship types; never invent real people's names or personal data.",
  "process": "Use repeatable methods or sequences for completing work; distinguish a process from a workflow instance or task.",
  "workflow": "Use coordinated flows of work across people or systems; describe workflow patterns, not individual process steps.",
  "location": "Use reusable physical or virtual location types; do not invent addresses or personal location details.",
  "resource": "Use resource classes required to perform work, such as people capacity, materials, facilities or information; avoid tool names.",
  "tool": "Use tools, equipment, software or instruments used to perform work; avoid describing the task or outcome itself."
});
const REQUIRED_TOP_LEVEL_TYPES = [
  { display_name: "Human Identity Classification", type_key: "human_identity", dimension_name: "Human Identity", dimension_key: "HUMAN_IDENTITY" },
  { display_name: "Work Classification", type_key: "work", dimension_name: "Work", dimension_key: "WORK" },
  { display_name: "Purpose & Requirement Classification", type_key: "purpose_requirement", dimension_name: "Purpose & Requirement", dimension_key: "PURPOSE_REQUIREMENT" },
  { display_name: "Execution Classification", type_key: "execution", dimension_name: "Execution", dimension_key: "EXECUTION" },
];

function fail(message, code, statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}
function normalizeKey(value) {
  return String(value || "").trim().toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function cleanText(value, max = 4000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function normalizeType(input = {}) {
  const displayName = cleanText(input.display_name ?? input.displayName, 150);
  const typeKey = normalizeKey(input.type_key ?? input.typeKey ?? displayName);
  const description = cleanText(input.description, 1000);
  const dimensionName = cleanText(input.dimension_name ?? input.dimensionName, 120);
  const dimensionKey = cleanText(input.dimension_key ?? input.dimensionKey ?? normalizeKey(dimensionName).toUpperCase(), 80).toUpperCase();
  if (displayName.length < 2 || !TYPE_KEY.test(typeKey)) fail("A valid type name and code are required.", "CLASSIFICATION_TYPE_INVALID");
  if (description.length < 20) fail("A meaningful Classification Type description of at least 20 characters is required.", "CLASSIFICATION_TYPE_DESCRIPTION_REQUIRED");
  if (dimensionName.length < 2 || !DIMENSION_KEY.test(dimensionKey)) fail("A valid dimension name and code are required.", "CLASSIFICATION_DIMENSION_INVALID");
  const status = String(input.status || "DRAFT").toUpperCase();
  if (!STATUSES.has(status)) fail("Status must be DRAFT, ACTIVE or ARCHIVED.", "CLASSIFICATION_TYPE_STATUS_INVALID");
  return {
    type_key: typeKey, display_name: displayName,
    description, dimension_key: dimensionKey, dimension_name: dimensionName,
    purpose: cleanText(input.purpose), parent_type_key: cleanText(input.parent_type_key ?? input.parentTypeKey, 80) || null,
    value_model: cleanText(input.value_model ?? input.valueModel, 40).toUpperCase() || "ENTITY",
    supports_hierarchy: input.supports_hierarchy === true || input.supportsHierarchy === true,
    supports_relationships: input.supports_relationships !== false && input.supportsRelationships !== false,
    status,
  };
}
function requireActor(ownerUserId) {
  const id = Number(ownerUserId);
  if (!Number.isSafeInteger(id) || id < 1) fail("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
  return id;
}
function extractAIText(response) {
  if (typeof response === "string") return response.trim();
  for (const value of [response?.reply, response?.text, response?.content, response?.output_text]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  if (Array.isArray(response?.content)) {
    const text = response.content.filter((item) => item?.type === "text" && typeof item.text === "string").map((item) => item.text).join("\n").trim();
    if (text) return text;
  }
  return "";
}

function extractJSONCandidate(text) {
  let cleaned = text.replace(/\uFEFF/g, "").trim();
  if (cleaned.startsWith("```")) cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { return JSON.parse(cleaned); } catch { /* Recover JSON wrapped in explanatory text. */ }
  const starts = [cleaned.indexOf("{"), cleaned.indexOf("[")].filter((index) => index >= 0).sort((a, b) => a - b);
  for (const start of starts) {
    const opening = cleaned[start]; const closing = opening === "{" ? "}" : "]";
    let depth = 0; let inString = false; let escaped = false;
    for (let index = start; index < cleaned.length; index += 1) {
      const char = cleaned[index];
      if (inString) { if (escaped) escaped = false; else if (char === "\\") escaped = true; else if (char.charCodeAt(0) === 34) inString = false; continue; }
      if (char.charCodeAt(0) === 34) { inString = true; continue; }
      if (char === opening) depth += 1;
      if (char === closing && --depth === 0) { try { return JSON.parse(cleaned.slice(start, index + 1)); } catch { break; } }
    }
  }
  return null;
}

function parseGeneratedTypes(response) {
  const raw = extractAIText(response);
  if (!raw) fail("Main AI returned an empty response. Please try again.", "AI_EMPTY_CLASSIFICATION_TYPES", 502);
  const parsed = extractJSONCandidate(raw);
  const types = Array.isArray(parsed) ? parsed : parsed?.types ?? parsed?.classification_types ?? parsed?.classificationTypes;
  if (!Array.isArray(types) || types.length === 0 || types.length > 40) fail("Main AI response could not be read as a type list. Please try again.", "AI_INVALID_CLASSIFICATION_JSON", 502);
  return types;
}

export function createClassificationTypeRegistryService({ repository, mainAIService, legacyService = null, managementRepository = null, activityService = null } = {}) {
  if (!repository) throw new TypeError("Classification type registry repository is required.");
  return Object.freeze({
    async list({ ownerUserId, page = 1, limit = 50, search = "", status = "ALL", dimension } = {}) {
      requireActor(ownerUserId);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
      if (!["DRAFT", "ACTIVE", "ARCHIVED", "ALL"].includes(status)) fail("Invalid registry status.", "CLASSIFICATION_TYPE_STATUS_INVALID");
      return repository.list({ search: cleanText(search, 120), status, dimension: cleanText(dimension, 80).toUpperCase() || undefined, limit: safeLimit, offset: (safePage - 1) * safeLimit });
    },
    async create({ ownerUserId, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const value = normalizeType(input);
      if (await repository.findByKey(value.type_key)) fail("A classification type with this code already exists.", "CLASSIFICATION_TYPE_DUPLICATE", 409);
      const created = await repository.create({ ...value, visibility_scope: "SYSTEM", owner_user_id: null, workspace_id: null, source: "MANUAL", metadata_json: input.metadata_json && typeof input.metadata_json === "object" ? input.metadata_json : {}, created_by: actor, updated_by: actor, created_at: new Date(), updated_at: new Date(), archived_at: null });
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: "classification.type.created", entityType: "classification_type", entityId: created?.id ?? value.type_key, outcome: "SUCCESS", details: { typeKey: value.type_key } });
      return created;
    },
    async update({ ownerUserId, id, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const row = await repository.findById(id);
      if (!row) fail("Classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const current = row.get ? row.get({ plain: true }) : row;
      const value = normalizeType({ ...current, ...input });
      if (value.type_key !== current.type_key) fail("Classification type code is immutable after creation.", "CLASSIFICATION_TYPE_KEY_IMMUTABLE");
      if (await repository.findByKey(value.type_key, id)) fail("A classification type with this code already exists.", "CLASSIFICATION_TYPE_DUPLICATE", 409);
      const updated = await repository.update(row, { ...value, updated_by: actor, archived_at: value.status === "ARCHIVED" ? new Date() : null });
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: "classification.type.updated", entityType: "classification_type", entityId: id, outcome: "SUCCESS", details: { updatedFields: Object.keys(input || {}).slice(0, 40) } });
      return updated;
    },
    async archive({ ownerUserId, id } = {}) {
      const actor = requireActor(ownerUserId);
      const row = await repository.findById(id);
      if (!row) fail("Classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const current = row.get ? row.get({ plain: true }) : row;
      if (current.status === "ARCHIVED") return current;
      const archived = await repository.update(row, { status: "ARCHIVED", archived_at: new Date(), updated_by: actor, updated_at: new Date() });
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: "classification.type.archived", entityType: "classification_type", entityId: id, outcome: "SUCCESS", details: { typeKey: current.type_key } });
      return archived;
    },
    async listValues({ ownerUserId, typeKey, page = 1, limit = 50, search = "", status = "ACTIVE" } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const type = await repository.findByKey(key);
      if (!type || type.status !== "ACTIVE") fail("Active classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
      if (!["ACTIVE", "ARCHIVED", "ALL"].includes(status)) fail("Invalid record status.", "CLASSIFICATION_VALUE_STATUS_INVALID");
      return repository.listValues({ typeKey: key, ownerUserId: actor, search: cleanText(search, 120), status, limit: safeLimit, offset: (safePage - 1) * safeLimit });
    },
    async createValue({ ownerUserId, typeKey, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const type = await repository.findByKey(key);
      if (!type || type.status !== "ACTIVE") fail("Active classification type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      const validation = validateClassificationInput(input);
      if (!validation.valid) fail(validation.message, validation.code);
      if (validation.value.parent_id && !await repository.findParentValue({ typeKey: key, id: validation.value.parent_id, ownerUserId: actor })) fail("Parent record is not available in this classification type.", "CLASSIFICATION_PARENT_NOT_FOUND", 404);
      const domainKey = normalizeClassificationDomain(input.domainKey || input.domain_key || "professional");
      if (!domainKey) fail("Domain must be Personal, Professional or IT.", "CLASSIFICATION_DOMAIN_INVALID");
      const created = await repository.createValue({ typeKey: key, values: { ...validation.value, visibility_scope: "PERSONAL", owner_user_id: actor, workspace_id: null, source: "MANUAL", created_by: actor, updated_by: actor, status: "ACTIVE", attributes_json: { domainKey, hierarchyVersion: 1 } } });
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: "classification.record.created", entityType: "classification_record", entityId: created?.id ?? null, outcome: "SUCCESS", details: { typeKey: key } });
      return created;
    },
    async updateValue({ ownerUserId, typeKey, id, input = {} } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const row = await repository.findValue({ typeKey: key, id, ownerUserId: actor });
      if (!row || row.visibility_scope === "SYSTEM") fail("Only your personal records can be updated.", "CLASSIFICATION_NOT_EDITABLE", 404);
      const validation = validateClassificationInput(input, { partial: true });
      if (!validation.valid) fail(validation.message, validation.code);
      const values = { ...validation.value, updated_by: actor };
      if (values.parent_id !== undefined && values.parent_id !== null) {
        if (String(values.parent_id) === String(id)) fail("A record cannot be its own parent.", "CLASSIFICATION_PARENT_CYCLE");
        if (!await repository.findParentValue({ typeKey: key, id: values.parent_id, ownerUserId: actor })) fail("Parent record is not available in this classification type.", "CLASSIFICATION_PARENT_NOT_FOUND", 404);
      }
      const updated = await repository.updateValue({ row, values });
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: "classification.record.updated", entityType: "classification_record", entityId: id, outcome: "SUCCESS", details: { typeKey: key, updatedFields: Object.keys(values).filter((field) => field !== "updated_by").slice(0, 40) } });
      return updated;
    },
    async archiveValue({ ownerUserId, typeKey, id } = {}) {
      const actor = requireActor(ownerUserId);
      const key = normalizeKey(typeKey);
      const row = await repository.findValue({ typeKey: key, id, ownerUserId: actor });
      if (!row || row.visibility_scope === "SYSTEM") fail("Only your personal records can be archived.", "CLASSIFICATION_NOT_ARCHIVABLE", 404);
      const archived = await repository.updateValue({ row, values: { status: "ARCHIVED", updated_by: actor } });
      if (activityService?.record) await activityService.record({ actorUserId: actor, actorType: "USER", module: "CLASSIFICATION", action: "classification.record.archived", entityType: "classification_record", entityId: id, outcome: "SUCCESS", details: { typeKey: key } });
      return archived;
    },
    async generateValues({ ownerUserId, typeKey, instruction = "", count = 15, responseLanguage = "auto", parentId = null, domain = "it", specification = {}, onProgress = null } = {}) {
      const reportProgress = async (progress, stage) => { try { await onProgress?.({ progress, stage }); } catch { /* progress reporting must not interrupt generation */ } };
      await reportProgress(8, "Validating classification type");
      const actor = requireActor(ownerUserId);
      if (!mainAIService || typeof mainAIService.generate !== "function") fail("Main AI is not available.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);
      const key = normalizeKey(typeKey);
      const legacy = LEGACY_TYPE_KEYS.has(key);
      const legacyRecordType = LEGACY_RECORD_TYPES[key] || key;
      const managementKey = LEGACY_RECORD_TYPES[key] ? key : Object.keys(LEGACY_RECORD_TYPES).find((item) => LEGACY_RECORD_TYPES[item] === key) || key;
      const domainContext = getClassificationDomainContext(domain, managementKey);
      const domainKey = domainContext.domainKey;
      const type = legacy
        ? await managementRepository?.findByKey(managementKey)
        : await repository.findByKey(key);
      if (!type) {
        fail(legacy ? "Classification Management was not found." : "Classification Type was not found.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      }
      if (!legacy && type.status !== "ACTIVE") {
        fail("Activate this classification type before generating its data.", "CLASSIFICATION_TYPE_NOT_FOUND", 404);
      }
      const safeCount = Math.min(100, Math.max(1, Number.parseInt(count, 10) || 15));
      const spec = specification && typeof specification === "object" && !Array.isArray(specification) ? specification : {};
      const requiredFields = Array.isArray(spec.requiredFields) ? spec.requiredFields.map((value) => cleanText(value, 80)).filter(Boolean).slice(0, 20) : [];
      const optionalFields = Array.isArray(spec.optionalFields) ? spec.optionalFields.map((value) => cleanText(value, 80)).filter(Boolean).slice(0, 20) : [];
      const qualityRules = Array.isArray(spec.qualityRules) ? spec.qualityRules.map((value) => cleanText(value, 300)).filter(Boolean).slice(0, 15) : [];
      const relationshipInstructions = cleanText(spec.relationshipInstructions, 1200);
      const scope = cleanText(spec.scope, 800);
      const chunkSize = 20;
      const selectedParentId = parentId === null || parentId === undefined || parentId === "" ? null : Number(parentId);
      if (selectedParentId !== null && (!Number.isSafeInteger(selectedParentId) || selectedParentId < 1)) {
        fail("Selected parent record is invalid.", "CLASSIFICATION_PARENT_INVALID");
      }
      const records = [];
      const totalChunks = Math.ceil(safeCount / chunkSize);
      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
        const chunkCount = Math.min(chunkSize, safeCount - records.length);
        const prompt = [
          "Generate useful, realistic records for the selected Human Activity Management collection.",
          `Management collection: ${type.display_name || key} ( ${key} ).`,
          `Purpose: ${cleanText(type.purpose || type.definition || type.description || "Classify reusable values under this management collection.", 500)}`,
          `Selected domain: ${domainContext.domainLabel} (${domainKey}). ${domainContext.domainDescription}`,
          `Domain-specific generation scope: ${scope || domainContext.generationScope}`,
          `Hierarchy: this Management is a child of these parent Management types when applicable: ${domainContext.parentManagementKeys.join(", ") || "domain root"}. Only link a parent when a matching existing record is found. Do not create any direct User relationship.`,
          'Return ONLY valid JSON in this exact shape: {"records":[{"name":"...","code":"optional short code","description":"...","relationships":[{"targetManagementKey":"industry","targetName":"...","relationshipType":"belongs_to"}]}]}',
          `Relationships are suggestions only. Primary parent Management types for this domain: ${domainContext.parentManagementKeys.join(", ") || "none"}. For each record, include a belongs_to suggestion to a matching existing primary parent when one exists; never invent a parent. Other allowed cross-relationships: ${(ALLOWED_RELATIONSHIP_TARGETS[key] || []).join(", ") || "none"}. Reference only existing records in the same selected domain when domain metadata is available. Never reference records from the current generated batch. Use empty relationships when no valid existing target applies.`,

          `Generate exactly ${chunkCount} distinct, non-duplicate records for batch ${chunkIndex + 1} of ${totalChunks}.`,
          "Names must be concise, reusable classification values, not tasks, explanations, or other classification types. Keep descriptions brief.",
          `Management-specific quality rules: ${MANAGEMENT_RECORD_GUIDANCE[managementKey] || "Generate records that fit the selected Management definition precisely, avoid neighboring classifications, and do not invent personal or sensitive data."}`,
          `Domain-specific quality rules: ${domainContext.qualityRules.join(" ")}`,
          domainKey === "it" ? `IT industry focus: ${IT_DOMAIN_GUIDANCE[key] || "Generate only information-technology-related records."}` : "",
          domainKey === "it" ? `Management-specific IT flow: ${IT_MANAGEMENT_FLOWS[key] || "Follow a clear IT-domain identification, classification, validation and existing-record relationship flow."}` : "",
          "Follow the selected domain hierarchy in order. Validate the Management classification. Relationships are optional and must target existing, verified records only; never update or delete linked records or create direct User relationships.",
          requiredFields.length ? `Required fields in each record: ${requiredFields.join(", ")}.` : "",
          optionalFields.length ? `Optional fields when relevant: ${optionalFields.join(", ")}.` : "",
          qualityRules.length ? `Additional quality and validation rules:\\n- ${qualityRules.join("\n- ")}` : "",
          relationshipInstructions ? `Relationship guidance: ${relationshipInstructions}. Use only valid existing parent references supplied by the application; never fabricate foreign keys or modify linked records.` : "",
          "Do not update, delete, rename, or replace existing records. Generate candidates only; the application will validate and insert missing records.",
          instruction ? `Additional user direction: ${cleanText(instruction, 1500)}` : "",
        ].filter(Boolean).join("\n");
        await reportProgress(18 + Math.round((chunkIndex / totalChunks) * 60), `Generating records batch ${chunkIndex + 1} of ${totalChunks}`);
        let response = await mainAIService.generate({
          message: prompt, responseLanguage, maxOutputTokens: 4000, thinkingLevel: "low", mode: "main",
          onProgress: (update) => reportProgress(18 + Math.round(((chunkIndex + (Number(update?.progress) || 0) / 100) / totalChunks) * 60), update?.stage || "Generating classification records"),
        });
        let parsed = extractJSONCandidate(extractAIText(response));
        let batchRecords = Array.isArray(parsed) ? parsed : parsed?.records ?? parsed?.values ?? parsed?.items;
        if (!Array.isArray(batchRecords) || !batchRecords.length) {
          await reportProgress(18 + Math.round(((chunkIndex + 0.5) / totalChunks) * 60), `Repairing batch ${chunkIndex + 1} response`);
          response = await mainAIService.generate({
            message: `Repair this into ONLY valid JSON with shape {"records":[{"name":"...","code":"...","description":"..."}]}. Return no markdown or explanation. Return no more than ${chunkCount} records.\n\n${extractAIText(response).slice(0, 10000)}`,
            responseLanguage, maxOutputTokens: 4000, thinkingLevel: "low", mode: "main",
          });
          parsed = extractJSONCandidate(extractAIText(response));
          batchRecords = Array.isArray(parsed) ? parsed : parsed?.records ?? parsed?.values ?? parsed?.items;
        }
        if (!Array.isArray(batchRecords) || !batchRecords.length) {
          fail(`Main AI response for batch ${chunkIndex + 1} could not be read. No records from this batch were saved.`, "AI_INVALID_CLASSIFICATION_RECORDS", 502);
        }
        records.push(...batchRecords.slice(0, chunkCount));
      }
      await reportProgress(90, "Checking duplicates and saving records");
      if (legacy && (!legacyService || typeof legacyService.createGenerated !== "function")) fail("Legacy classification data generation is not configured.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);
      let existingRows = [];
      if (legacy) {
        // Legacy classification listing is capped at 100 rows per request.
        // Scan its pages so duplicate detection is not limited to the first page.
        for (let page = 1; page <= 100; page += 1) {
          const existing = await legacyService.list({ type: legacyRecordType, ownerUserId: actor, page, limit: 100, search: "", status: "ALL" });
          existingRows.push(...(existing.rows || []));
          if (existingRows.length >= Number(existing.count || 0) || !existing.rows?.length) break;
        }
      } else {
        const existing = await repository.listValues({ typeKey: key, ownerUserId: actor, search: "", status: "ALL", limit: 1000, offset: 0 });
        existingRows = existing.rows || [];
      }
      const known = new Set(existingRows.map((row) => String(row.name || "").trim().toLowerCase()));
      const saved = []; const skipped = []; let relationshipCreatedCount = 0;
      for (const candidate of records.slice(0, safeCount)) {
        const input = { name: cleanText(candidate?.name, 150), code: cleanText(candidate?.code, 80) || null, description: cleanText(candidate?.description, 1000), ...(selectedParentId !== null ? { parentId: selectedParentId } : {}) };
        const validation = validateClassificationInput(input);
        if (!validation.valid || known.has(input.name.toLowerCase())) { skipped.push({ name: input.name, reason: validation.valid ? "DUPLICATE" : validation.code }); continue; }
        const row = legacy
          ? await legacyService.createGenerated({ type: legacyRecordType, input, ownerUserId: actor, domainKey })
          : await repository.createValue({ typeKey: key, values: { ...validation.value, visibility_scope: "PERSONAL", owner_user_id: actor, workspace_id: null, source: "AI", created_by: actor, updated_by: actor, status: "ACTIVE", attributes_json: { domainKey, hierarchyVersion: 1 } } });
        known.add(input.name.toLowerCase()); saved.push(row);
        const relationSuggestions = Array.isArray(candidate?.relationships) ? candidate.relationships.slice(0, 8) : [];
        for (const suggestion of relationSuggestions) {
          const targetManagementKey = normalizeKey(suggestion?.targetManagementKey);
          const targetType = LEGACY_RECORD_TYPES[targetManagementKey];
          const targetName = cleanText(suggestion?.targetName, 150);
          const relationshipType = cleanText(suggestion?.relationshipType, 80);
          if (!targetType || !(ALLOWED_RELATIONSHIP_TARGETS[key] || []).includes(targetManagementKey) || targetType === legacyRecordType || !targetName || !relationshipType || !legacyService?.findGeneratedRelationshipTarget || !legacyService?.createGeneratedRelationship) {
            skipped.push({ name: input.name, reason: "RELATIONSHIP_SUGGESTION_INVALID" });
            continue;
          }
          const target = await legacyService.findGeneratedRelationshipTarget({ type: targetType, name: targetName, ownerUserId: actor });
          if (!target) {
            skipped.push({ name: input.name, reason: "RELATIONSHIP_TARGET_NOT_FOUND", targetManagementKey, targetName });
            continue;
          }
          let targetAttributes = target.attributes_json || {};
          if (typeof targetAttributes === "string") { try { targetAttributes = JSON.parse(targetAttributes); } catch { targetAttributes = {}; } }
          const targetDomainKey = targetAttributes.domainKey || "it";
          if (targetDomainKey !== domainKey) {
            skipped.push({ name: input.name, reason: "RELATIONSHIP_DOMAIN_MISMATCH", targetManagementKey, targetName });
            continue;
          }
          const link = await legacyService.createGeneratedRelationship({
            sourceType: legacyRecordType, sourceId: row.id, targetType, targetId: target.id,
            relationshipType, ownerUserId: actor,
          });
          if (link.created) relationshipCreatedCount += 1;
          else if (link.reason !== "ALREADY_EXISTS") skipped.push({ name: input.name, reason: link.reason || "RELATIONSHIP_NOT_CREATED" });
        }
      }
      await reportProgress(97, "Finalizing classification records");
      if (activityService?.record && saved.length) await activityService.record({ actorUserId: actor, actorType: "AI", module: "CLASSIFICATION", action: "classification.records.generated", entityType: "classification_record_batch", outcome: "SUCCESS", details: { typeKey: key, domainKey, generatedCount: records.length, savedCount: saved.length, relationshipCreatedCount, skippedCount: skipped.length } });
      return { typeKey: key, domainKey, generatedCount: records.length, savedCount: saved.length, relationshipCreatedCount, skippedCount: skipped.length, records: saved, skipped };
    },
    async generate({ ownerUserId, instruction = "", dimensions = [], count = 20, responseLanguage = "auto", onProgress = null } = {}) {
      const reportProgress = async (progress, stage) => { try { await onProgress?.({ progress, stage }); } catch { /* progress reporting must not interrupt generation */ } };
      await reportProgress(5, "Preparing Classification Types generation");
      const actor = requireActor(ownerUserId);
      if (!mainAIService || typeof mainAIService.generate !== "function") fail("Main AI is not available.", "AI_CLASSIFICATION_GENERATION_UNAVAILABLE", 503);
      const safeCount = Math.min(40, Math.max(REQUIRED_TOP_LEVEL_TYPES.length, Number.parseInt(count, 10) || 12));
      const selectedDimensions = Array.isArray(dimensions) ? dimensions.map(item => cleanText(item, 120)).filter(Boolean).slice(0, 20) : [];
      const prompt = [
        "Act as a global Human Activity Management taxonomy architect.",
        "Design top-level Classification Types that can organize human tasks across all countries, professions, industries, employment types, self-employment, household activities, education, public service, volunteering, and personal life.",
        "The user has explicitly selected FOUR REQUIRED foundation Classification Types. You MUST include all four in every successful response, with these exact display_name and type_key values: Human Identity Classification (human_identity); Work Classification (work); Purpose & Requirement Classification (purpose_requirement); Execution Classification (execution).",
        "Do NOT omit, rename, merge, replace, or treat these four as optional examples. They are the permanent foundation of this taxonomy.",
        "In addition to those four required types, independently discover and generate other broad, useful top-level Classification Types at the same abstraction level wherever the global human-task domain needs them. The additional types must complement the four foundations, not duplicate or overlap them.",
        "Study the complete human-task domain across all countries, professions, industries, employment types, self-employment, household activities, education, public service, volunteering, and personal life.",
        `Generate between 4 and ${safeCount} high-value, distinct top-level Classification Types. The first four required types are mandatory; use the remaining capacity for additional well-justified types. Prefer a small, complete, non-overlapping taxonomy over unnecessary categories.`,
        "A Classification Type must be a broad, reusable organizing dimension that can contain many Management Records. It must describe a major aspect of human tasks, not one individual value or record.",
        "Examples of acceptable broad dimensions include human identity and capability, work/activity nature, purpose and outcomes, execution and methods, context and environment, resources and tools, time and scheduling, collaboration and stakeholders, governance and constraints, and lifecycle or performance. Include only dimensions that are genuinely useful and avoid splitting closely related concepts without a strong reason.",
        "Do NOT treat Profession, Role, Designation, Skill, Expertise, Category, Responsibility, Department, Business, Industry, Requirement, Goal, Objective, Project, Client, Process, Workflow, Location, Resource, or Tool as top-level Classification Types. These are examples of Management Records that belong inside suitable Classification Types at the next management stage.",
        "Do not generate actual task records, task descriptions, schedules, activity logs, attributes, metrics, or sample values. This request is ONLY for the top-level Classification Type definitions.",
        "Avoid duplicate, synonymous, overlapping, overly narrow, technology-specific, or profession-specific types. Types must be reusable globally across human activities.",
        "For every type, generate BOTH a clear display_name and a meaningful, non-empty description (at least 1-2 complete sentences explaining what the type classifies, what belongs inside it, and its boundary). Never leave description blank, generic, or repeat the type name only. Also provide a unique lowercase snake_case type_key, dimension_name, matching uppercase snake_case dimension_key, purpose, parent_type_key (null for top-level types), value_model (ENTITY or ENUM), supports_hierarchy, and supports_relationships.",
        'Return ONLY valid JSON in this exact shape: {"types":[{"display_name":"...","type_key":"...","description":"...","dimension_name":"...","dimension_key":"...","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":true,"supports_relationships":true}]}',
        "Do not include markdown fences, comments, or explanatory text outside the JSON object.",
        selectedDimensions.length ? `Prioritize these requested dimensions where relevant, but do not create duplicates: ${selectedDimensions.join(", ")}.` : "",
        instruction ? `Additional design direction: ${cleanText(instruction, 1500)}` : "",
      ].filter(Boolean).join("\n");
      await reportProgress(15, "Preparing taxonomy design prompt");
      let aiResponse = await mainAIService.generate({ message: prompt, responseLanguage, maxOutputTokens: 4000, thinkingLevel: "low", mode: "main", onProgress: (update) => reportProgress(15 + Math.round((Number(update?.progress) || 0) * 0.55), update?.stage || "Generating Classification Types") });
      let generated;
      try { generated = parseGeneratedTypes(aiResponse); }
      catch (firstError) {
        if (firstError.code !== "AI_INVALID_CLASSIFICATION_JSON") throw firstError;
        const repairMessage = [
          "The previous response was not valid JSON. Repair it as a globally useful Human Activity Management top-level Classification Type catalogue.",
          'Return ONLY this JSON structure: {"types":[{"display_name":"Human Identity Classification","type_key":"human_identity","description":"...","dimension_name":"Human Identity","dimension_key":"HUMAN_IDENTITY","purpose":"...","parent_type_key":null,"value_model":"ENTITY","supports_hierarchy":true,"supports_relationships":true}]}',
          "The repaired response MUST include all four foundation types with exact names and keys: Human Identity Classification (human_identity), Work Classification (work), Purpose & Requirement Classification (purpose_requirement), and Execution Classification (execution).",
          "Also include any additional, globally useful, non-overlapping top-level types discovered in the original request. Do not omit or replace the four foundations.",
          "Every Classification Type MUST include a useful, non-empty description of at least 1-2 complete sentences explaining its meaning, what it classifies, and its scope. Do not leave descriptions blank or generic.",
      "Do not include Management Records such as Profession, Role, Skill, Goal, Project, Process, Location, Resource, or Tool as top-level types. Do not include actual tasks, schedules, logs, attributes, or sample values.",
          "Do not add markdown, comments, or explanatory text. Every type must have all required fields and a unique type_key and dimension_key.",
          "Previous response to repair:",
          extractAIText(aiResponse).slice(0, 12000),
        ].join("\n\n");
        await reportProgress(78, "Repairing Classification Types response");
        aiResponse = await mainAIService.generate({ message: repairMessage, responseLanguage, maxOutputTokens: 4000, thinkingLevel: "low", mode: "main", onProgress: (update) => reportProgress(20 + Math.round((Number(update?.progress) || 0) * 0.55), update?.stage || "Repairing Classification Types") });
        generated = parseGeneratedTypes(aiResponse);
      }
      await reportProgress(90, "Validating and saving Classification Types");
      const saved = [];
      const skipped = [];
      for (const candidate of generated) {
        try {
          const value = normalizeType({ ...candidate, status: "DRAFT" });
          if (await repository.findByKey(value.type_key)) { skipped.push({ type_key: value.type_key, reason: "ALREADY_EXISTS" }); continue; }
          const row = await repository.create({ ...value, visibility_scope: "SYSTEM", owner_user_id: null, workspace_id: null, source: "AI", metadata_json: { generatedBy: "MAIN_AI" }, created_by: actor, updated_by: actor, created_at: new Date(), updated_at: new Date(), archived_at: null });
          saved.push(row);
        } catch (error) {
          skipped.push({ type_key: normalizeKey(candidate?.type_key || candidate?.display_name), reason: error.code || "INVALID_GENERATED_TYPE" });
        }
      }
      await reportProgress(97, "Finalizing Classification Types");
      if (activityService?.record && saved.length) await activityService.record({ actorUserId: actor, actorType: "AI", module: "CLASSIFICATION", action: "classification.types.generated", entityType: "classification_type_batch", outcome: "SUCCESS", details: { generatedCount: generated.length, savedCount: saved.length, skippedCount: skipped.length } });
      return { generatedCount: generated.length, savedCount: saved.length, skippedCount: skipped.length, types: saved, skipped };
    },
  });
}
