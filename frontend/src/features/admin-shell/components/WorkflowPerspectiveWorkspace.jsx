import { useMemo, useState } from "react";
import {
  ArrowLeftRight, Bot, Braces, CheckCircle2, ChevronRight, Code2,
  Database, GitBranch, Layers3, ShieldCheck, Workflow,
} from "lucide-react";

const adminDataDomains = [
  { title: "Human identity", items: ["Professions", "Roles", "Designations", "Skills", "Expertise"], note: "Who can perform the work and what they know." },
  { title: "Work context", items: ["Categories", "Responsibilities", "Departments", "Businesses", "Industries"], note: "Where work belongs and how it is organized." },
  { title: "Purpose & requirements", items: ["Requirements", "Goals", "Objectives", "Projects", "Clients"], note: "Why the work exists and what outcome is needed." },
  { title: "Execution context", items: ["Processes", "Workflows", "Locations", "Resources", "Tools"], note: "How, where and with what the work can be performed." },
];

const perspectives = [
  { id: "admin", label: "Master Admin", eyebrow: "Project data & governance", icon: Database, tone: "teal" },
  { id: "developer", label: "Developer", eyebrow: "Build & maintain the flow", icon: Code2, tone: "blue" },
  { id: "ai", label: "Aether AI", eyebrow: "Understand, plan & execute", icon: Bot, tone: "violet" },
];

const verifiedImplementationTraces = {
  "classification-management": {
    label: "Classification Management · verified source trace",
    note: "Verified chain now covers Admin routes, pages, API transport and backend runtime. The source trace distinguishes the shared Type Registry, Management Definitions, dedicated Classification Records and task relationship endpoints.",
    stages: [
      { title: "API mount", detail: "backend-new/src/app/routes.js", evidence: "createClassificationRuntime({ supabase, authenticate, mainAIService, ... }) → api.use(\"/classifications\", classification.router)", kind: "API prefix: /api/classifications" },
      { title: "Runtime composition", detail: "backend-new/src/modules/classification-management/infrastructure/createClassificationRuntime.js", evidence: "Registers models, creates repositories and application services, then composes type-registry, management and classification routers.", kind: "Composition root" },
      { title: "HTTP router + auth", detail: "backend-new/src/modules/classification-management/api/createClassificationRouter.js", evidence: "Applies authenticate middleware; mounts /types and /managements; exposes record CRUD and task-link routes.", kind: "Authenticated router" },
      { title: "Controller", detail: "backend-new/src/modules/classification-management/api/createClassificationController.js", evidence: "Resolves classification type, reads req.auth.userId, validates pagination inputs and maps service results/errors to HTTP responses.", kind: "Request/response boundary" },
      { title: "Application service", detail: "backend-new/src/modules/classification-management/application/classificationService.js", evidence: "Enforces ownership/authentication, input validation, parent hierarchy, duplicate prevention and protects referenced records.", kind: "Business rules" },
      { title: "Repository", detail: "backend-new/src/modules/classification-management/infrastructure/createClassificationRepository.js", evidence: "Queries classification models and resolves relationships, aliases, child records and optional task links.", kind: "Persistence adapter" },
      { title: "Supabase models", detail: "backend-new/src/database/models/registerClassificationModels.js", evidence: "Defines Sequelize models on the Supabase connection; model registration does not run sync/alter.", kind: "Database model mapping" },
    ],
    frontendFlows: [{"title":"Classification Types","route":"/admin/human-activity/classification-types","page":"frontend/src/features/human-activity/pages/ClassificationTypeManagementPage.jsx","api":"GET /classifications/types; POST /classifications/types/generate; PATCH /classifications/types/:id","note":"Master Admin page; reads registry and generates or updates shared type definitions."},{"title":"Management Collections","route":"/admin/human-activity/classifications","page":"frontend/src/features/human-activity/pages/ClassificationManagementPage.jsx","api":"GET /classifications/types; GET /classifications/managements; POST /classifications/managements/generate; PATCH /classifications/managements/:key/status","note":"Selects a type, generates management definitions as drafts, and activates or archives them."},{"title":"Classification Records","route":"/admin/human-activity/:managementKey","page":"frontend/src/features/human-activity/pages/ClassificationCollectionManagementPage.jsx","api":"GET/POST/PATCH/DELETE /classifications/:type; POST /classifications/types/:typeKey/records/generate; GET /classifications/:type/:id/task-links","note":"Dedicated legacy tables handle the current 20 classifications; generic type-value generation is available through the type registry route."},{"title":"Profession Records","route":"/admin/human-activity/professions","page":"frontend/src/features/human-activity/pages/ProfessionManagementPage.jsx","api":"GET/POST/PATCH/DELETE /classifications/professions; POST /classifications/types/professions/records/generate; GET /classifications/professions/:id/task-links","note":"Profession-specific UI with scoped AI generation and task-link inspection."}],
    aiIntegration: {"title":"Task ↔ Classification relationship capability","api":"/api/task-collections/tasks/:taskId/classifications; /api/task-collections/:collectionId/tasks/:taskId/classifications","source":"backend-new/src/modules/task-collections/infrastructure/createTaskCollectionRuntime.js → createTaskClassificationLinkRouter.js → taskClassificationLinkService.js → sequelizeTaskClassificationLinkRepository.js","evidence":"Task runtime registers shared classification models and mounts owner-scoped GET/POST/PATCH/DELETE relationship routes. Links validate task ownership, active classification visibility, canonical type and domain compatibility. Collection-free task links are also supported.","boundary":"Aether's runtime execution pipeline now loads the current task's linked classifications through listForAI before Task Understanding. Only active, visible and domain-compatible records are passed as bounded reference context; this does not grant permissions or override the user's task.","ui":"frontend/src/features/human-activity/pages/TaskManagementPage.jsx — task creation can attach an optional classification; Manage Classifications can list, add, change relationship type and archive links. It also displays keyword/domain suggestions and requires Review & link before persisting each suggestion."},
    aiPipeline: {"title":"Aether runtime pipeline — verified source trace","source":"backend-new/src/modules/task-collections/application/createAetherTaskExecutionPipelineService.js","runtime":"backend-new/src/modules/task-collections/infrastructure/createTaskCollectionRuntime.js","stages":[{"name":"Load owned task","source":"taskService.getIndependent({ taskId, ownerUserId })","result":"Loads task title, description, priority, status and domain."},{"name":"Load linked classifications","source":"taskClassificationLinkService.listForAI({ collectionId, taskId, ownerUserId })","result":"Re-checks task ownership, record visibility/status and domain compatibility; ignores inaccessible or mismatched records."},
  {"name":"Build AI context","source":"additionalInstructions + task metadata + bounded classification reference summary","result":"Adds linked classification type, record name, slug and relationship type under an explicit untrusted-reference boundary."},{"name":"Task Understanding","source":"taskUnderstandingAbility.understand({ task, context, userPreferences })","result":"Main AI structures intent, scope, constraints and success criteria."},{"name":"Task Analysis","source":"taskAnalysisAbility.analyze({ task, understanding, context })","result":"Main AI assesses complexity, dependencies, resource needs and risks."},{"name":"Task Decomposition","source":"taskDecompositionAbility.decompose({ task, understanding, analysis, context })","result":"Builds subtask decomposition."},{"name":"Execution Planning","source":"executionPlanningAbility.plan({ understanding, analysis, decomposition, context, userPreferences })","result":"Prepares readiness, execution waves, resource gaps and approval gates."}],"gap":"The execution pipeline consumes only explicit task links. Task Management now also exposes a separate deterministic suggestion flow that searches active, visible, domain-compatible records by task keywords; suggestions remain unlinked until a user reviews and accepts them.","next":"Future improvement: semantic matching and relationship-aware recommendations may improve recall, but must preserve explicit review, visibility, domain filters and no-auto-link behavior."},
    adminActions: [{"title":"Classification Type Registry","route":"/api/classifications/types","actions":"Authenticated read. Main AI generation, manual creation, update and safe archive are Master Admin-only."},{"title":"Management Definitions","route":"/api/classifications/managements","actions":"Authenticated read. Main AI generation as DRAFT and ACTIVE / ARCHIVED status changes are Master Admin-only."},{"title":"Legacy Classification Records","route":"/api/classifications/:type","actions":"Authenticated list, create, update and soft-archive against the existing 20 dedicated classification tables, with ownership and linked-record protections."},{"title":"Task Classification Suggestions","route":"/api/task-collections/:collectionId/tasks/:taskId/classification-suggestions","actions":"Searches active, visible records using task keywords and domain compatibility. Returns suggestions only; the UI requires explicit user review before creating a link."},{"title":"Generic Type Values","route":"/api/classifications/types/:typeKey/records","actions":"List generic values; generate with Main AI; create, update or soft-archive owned personal values in classification_type_values. This is separate from legacy dedicated-table CRUD."}],
    adminSubflows: [{"title":"Type registry","source":"createClassificationTypeRegistryRouter.js","service":"classificationTypeRegistryService.js","repo":"classificationTypeRegistryRepository.js","note":"Registry definitions and generic type-value operations."},{"title":"Management definitions","source":"createClassificationManagementRouter.js","service":"classificationManagementService.js","repo":"classificationManagementRepository.js","note":"Master Admin controls generated Management Definitions and their DRAFT / ACTIVE / ARCHIVED lifecycle."},{"title":"Legacy classification records","source":"createClassificationRouter.js","service":"classificationService.js","repo":"createClassificationRepository.js","note":"Authenticated CRUD/search for existing dedicated classification tables, plus optional task links."}],
    aiBoundary: "Verified runtime connection: Aether reads explicit task-classification links before understanding and planning. Separately, the Task Management UI requests keyword-based suggestions for unlinked records; the user must review and accept each suggestion before it becomes a task relationship.",
    tables: [
      "classification_professions · classification_roles · classification_designations · classification_skills · classification_expertise",
      "classification_categories · classification_responsibilities · classification_departments · classification_businesses · classification_industries",
      "classification_requirements · classification_goals · classification_objectives · classification_projects · classification_clients",
      "classification_processes · classification_workflows · classification_locations · classification_resources · classification_tools",
      "classification_relationships · classification_aliases · classification_generation_runs",
      "classification_type_registry · classification_type_candidates · classification_type_values · classification_management_registry",
    ],
  },
};

const toneStyles = {
  teal: { icon: "bg-teal-500/10 text-teal-700 dark:text-teal-300", border: "border-teal-500/25", marker: "bg-teal-500", wash: "from-teal-500/10" },
  blue: { icon: "bg-blue-500/10 text-blue-700 dark:text-blue-300", border: "border-blue-500/25", marker: "bg-blue-500", wash: "from-blue-500/10" },
  violet: { icon: "bg-violet-500/10 text-violet-700 dark:text-violet-300", border: "border-violet-500/25", marker: "bg-violet-500", wash: "from-violet-500/10" },
};

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function TaskList({ items, tone, numbered = false }) {
  if (!items.length) return <p className="text-xs text-muted-foreground">No mapped items are registered for this workflow yet.</p>;
  return <ol className="space-y-2">
    {items.map((item, index) => <li key={typeof item === "string" ? item : item.title || index} className="flex gap-2.5 rounded-xl border border-border/80 bg-background/75 p-3">
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${tone.icon}`}>{numbered ? String(index + 1).padStart(2, "0") : <CheckCircle2 className="h-3.5 w-3.5" />}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold leading-5 text-foreground">{typeof item === "string" ? item : item.title}</p>
        {item?.objective && <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{item.objective}</p>}
        {item?.deliverables?.length > 0 && <p className="mt-1 text-[10px] leading-4 text-muted-foreground">Deliverables: {item.deliverables.join(" · ")}</p>}
        {item?.acceptanceCriteria?.length > 0 && <p className="mt-1 text-[10px] leading-4 text-muted-foreground">Done when: {item.acceptanceCriteria.join(" · ")}</p>}
      </div>
    </li>)}
  </ol>;
}

export default function WorkflowPerspectiveWorkspace({
  workflow, microFlow, entities, allEntities = entities, relationships, adminAiMapping, developmentTasks, onSelectWorkflow, onClose,
}) {
  const [activePerspective, setActivePerspective] = useState("admin");
  const related = useMemo(() => {
    if (!workflow) return [];
    const shared = relationships.filter((edge) =>
      (edge.type === "uses" || edge.type === "depends_on") &&
      (edge.from === workflow.id || edge.to === workflow.id)
    );
    const bridgeIds = new Set(shared.map((edge) => edge.from === workflow.id ? edge.to : edge.from));
    const linked = new Map();
    relationships.forEach((edge) => {
      if (!["uses", "depends_on"].includes(edge.type)) return;
      if (!bridgeIds.has(edge.from) && !bridgeIds.has(edge.to)) return;
      const otherId = bridgeIds.has(edge.from) ? edge.to : edge.from;
      if (!otherId || otherId === workflow.id) return;
      const other = allEntities.find((item) => item.id === otherId && item.type === "workflow");
      if (!other) return;
      const bridge = bridgeIds.has(edge.from) ? edge.from : edge.to;
      const bridgeEntity = allEntities.find((item) => item.id === bridge);
      if (!linked.has(other.id)) linked.set(other.id, { workflow: other, via: bridgeEntity?.name || "Shared dependency" });
    });
    return [...linked.values()];
  }, [workflow, entities, allEntities, relationships]);

  if (!workflow) return null;
  const workflowKey = workflow.id.split(":").pop();
  const adminData = entities.filter((item) => item.type === "management" &&
    relationships.some((edge) => (edge.from === workflow.id && edge.to === item.id) || (edge.to === workflow.id && edge.from === item.id)));
  const adminRoutes = adminData.flatMap((management) => relationships
    .filter((edge) => edge.from === management.id && edge.type === "contains")
    .map((edge) => allEntities.find((item) => item.id === edge.to && item.type === "page"))
    .filter(Boolean)
    .map((page) => ({ management, page })));
  const workflowEntityId = workflow.id.startsWith("workflow:") ? workflow.id : `workflow:${workflow.id}`;
  const developerPipeline = useMemo(() => {
    const linkedEdges = relationships.filter((edge) =>
      edge.from === workflowEntityId || edge.to === workflowEntityId
    );
    const linkedItems = linkedEdges.map((edge) => {
      const entityId = edge.from === workflowEntityId ? edge.to : edge.from;
      const entity = allEntities.find((item) => item.id === entityId);
      return entity ? { entity, relation: edge.type } : null;
    }).filter(Boolean);
    return {
      entrypoints: linkedItems.filter(({ entity }) => ["page", "api"].includes(entity.type)),
      components: linkedItems.filter(({ entity }) => ["component", "ability", "module"].includes(entity.type) && ["uses", "implements"].includes(linkedItems.find((item) => item.entity.id === entity.id)?.relation)),
      dependencies: linkedItems.filter(({ entity, relation }) => ["dependency", "infrastructure"].includes(entity.type) && relation === "depends_on"),
    };
  }, [workflowEntityId, relationships, allEntities]);
  const adminTasks = adminAiMapping?.adminActions?.length
    ? adminAiMapping.adminActions
    : adminData.length
      ? adminData.map((item) => `Create, maintain and relate records in ${item.name} so connected Aether workflows can use consistent project context.`)
      : [
          `Maintain the project data, configuration and approved resources required by the ${workflow.name} workflow.`,
          "Review related data quality, ownership and access boundaries.",
          "Keep relevant management records and relationships current for downstream workflows.",
        ];
  const developerTasks = [
    ...(developmentTasks || []),
    ...(workflow.components || []).map((component) => ({
      title: `Build and maintain: ${component}`,
      objective: `Implement and integrate this component as part of the ${workflow.name} workflow.`,
      deliverables: ["Component implementation", "Integration with the workflow contract"],
      acceptanceCriteria: ["Works with the registered workflow entrypoint", "Errors and unsupported states are handled explicitly"],
    })),
    ...(workflow.entrypoints || []).map((entrypoint) => ({
      title: `Connect and validate ${entrypoint}`,
      objective: "Ensure the page or API entrypoint routes into the correct workflow and respects its access boundary.",
      deliverables: ["Entrypoint integration", "Input and permission validation"],
      acceptanceCriteria: ["Valid requests reach the intended workflow", "Invalid or unauthorized requests fail safely"],
    })),
  ];
  const aiTasks = microFlow?.steps?.length
    ? microFlow.steps
    : adminAiMapping?.aiMethods || [
        "Understand the request and determine the relevant workflow context.",
        "Inspect available data, relationships, capabilities and resource constraints.",
        "Prepare a plan, execute only through authorized capabilities, and validate the result.",
      ];
  const tone = toneStyles[perspectives.find((item) => item.id === activePerspective)?.tone || "teal"];

  return <section className="border-t border-border bg-gradient-to-br from-muted/30 via-background to-muted/10 p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300"><Workflow className="h-3 w-3" /> Workflow workspace</span>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] text-muted-foreground">{workflow.area}</span>
        </div>
        <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">{workflow.name}</h3>
        <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">{workflow.summary}</p>
      </div>
      <div className="flex items-start gap-2">
        <div className="rounded-xl border border-border bg-card px-3 py-2 text-right">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Workflow owner</p>
          <p className="mt-0.5 text-xs font-semibold text-foreground">{workflow.owner === "AETHER_AI" ? "Aether AI" : workflow.owner === "MASTER_ADMIN" ? "Master Admin" : "Shared contract"}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-xl border border-border bg-card px-3 py-2 text-[10px] font-semibold text-muted-foreground transition hover:bg-muted">Close detail</button>
      </div>
    </div>

    <div className="mt-5 grid gap-2 md:grid-cols-3">
      {perspectives.map(({ id, label, eyebrow, icon: Icon, tone: color }) => {
        const style = toneStyles[color];
        const active = activePerspective === id;
        return <button key={id} type="button" onClick={() => setActivePerspective(id)} aria-pressed={active}
          className={`group rounded-2xl border p-3.5 text-left transition-all ${active ? `${style.border} bg-gradient-to-br ${style.wash} via-card to-card shadow-sm ring-1 ring-inset ring-current/5` : "border-border bg-card hover:border-foreground/20 hover:bg-muted/30"}`}>
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.icon}`}><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">{label}</span><span className="mt-0.5 block text-[10px] text-muted-foreground">{eyebrow}</span></span>
            <ChevronRight className={`h-4 w-4 transition-transform ${active ? "translate-x-0.5 text-foreground" : "text-muted-foreground"}`} />
          </div>
          <span className="mt-3 block text-[10px] leading-4 text-muted-foreground">{id === "admin" ? "What project information and controls must Admin manage?" : id === "developer" ? "What must be built to make this workflow work?" : "How will Aether understand and handle the work?"}</span>
        </button>;
      })}
    </div>

    <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tone.icon}`}>{activePerspective === "admin" ? <Database className="h-4 w-4" /> : activePerspective === "developer" ? <Code2 className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</span>
          <div><p className="text-xs font-semibold text-foreground">{perspectives.find((item) => item.id === activePerspective)?.label} work breakdown</p><p className="text-[10px] text-muted-foreground">{activePerspective === "admin" ? "Project data, relationships, configuration and governance" : activePerspective === "developer" ? "Frontend, backend, integration and quality work" : "Intent, context, planning, execution and validation"}</p></div>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground">{activePerspective === "admin" ? adminTasks.length : activePerspective === "developer" ? developerTasks.length : aiTasks.length} mapped actions</span>
      </div>
      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {activePerspective === "admin" && <div className="space-y-4">
            <div className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-3.5"><p className="text-xs font-semibold text-foreground">Master Admin builds the project context Aether relies on</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Admin maintains management records and the relationships between them—such as professions, skills, goals, projects, requirements, processes, workflows, resources and tools. The exact records shown below are the ones linked to this workflow in the architecture map.</p></div>
            <TaskList items={adminTasks} tone={tone} numbered />
            <div><div className="mb-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Project data foundation maintained by Admin</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">These shared data domains give Aether structured context. Each workflow uses only the domains connected to its actual requirements.</p></div><div className="grid gap-2 sm:grid-cols-2">{adminDataDomains.map((domain) => <div key={domain.title} className="rounded-xl border border-teal-500/15 bg-teal-500/[0.035] p-3"><p className="text-xs font-semibold text-foreground">{domain.title}</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">{domain.note}</p><div className="mt-2 flex flex-wrap gap-1">{domain.items.map((item) => <span key={item} className="rounded-md bg-background px-2 py-1 text-[9px] text-muted-foreground">{item}</span>)}</div></div>)}</div></div>
            {adminData.length > 0 && <div><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Directly connected management areas</p><div className="flex flex-wrap gap-2">{adminData.map((item) => <span key={item.id} className="rounded-lg border border-teal-500/20 bg-teal-500/5 px-2.5 py-1.5 text-[10px] font-medium text-foreground">{item.name}</span>)}</div></div>}
            <div>
              <div className="mb-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Admin pages connected to this workflow</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">These page routes are registered under the management areas linked to this workflow. They identify where Admin maintains the related project context.</p></div>
              {adminRoutes.length > 0 ? <div className="grid gap-2 sm:grid-cols-2">{adminRoutes.map(({ management, page }) => <div key={page.id} className="rounded-xl border border-teal-500/15 bg-background p-3"><p className="text-xs font-semibold text-foreground">{management.name}</p><p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{page.name}</p></div>)}</div> : <p className="rounded-xl border border-dashed border-border p-3 text-[10px] leading-4 text-muted-foreground">No explicit Admin page route is linked to this workflow in the current architecture registry. The management mapping needs review; this does not mean the Admin capability is unavailable.</p>}
            </div>
          </div>}
          {activePerspective === "developer" && <div className="space-y-3">
            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3.5"><p className="text-xs font-semibold text-foreground">Developer creates the capabilities and contracts</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">These proposed work items are derived from registered components and entrypoints. They are a development breakdown, not proof that a component is missing or a persisted Task Management backlog.</p></div>
            <div className="rounded-xl border border-blue-500/20 bg-background p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Registered implementation pipeline</p><span className="rounded-full bg-blue-500/10 px-2 py-1 text-[9px] font-semibold text-blue-700 dark:text-blue-300">{workflow.status || "STATUS NOT REGISTERED"}</span></div>
              <p className="mt-1 text-[10px] leading-4 text-muted-foreground">This trace follows the current architecture registry relationships. It shows registered boundaries, not verified source-code execution or runtime health.</p>
              <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-[10px] font-semibold text-foreground">01 · Entry points</p><p className="mt-1 text-[9px] text-muted-foreground">Where the flow enters</p>{developerPipeline.entrypoints.length ? developerPipeline.entrypoints.map(({ entity }) => <p key={entity.id} className="mt-2 break-all font-mono text-[10px] text-foreground">{entity.name}</p>) : <p className="mt-2 text-[10px] text-muted-foreground">No linked page/API node</p>}</div>
                <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-[10px] font-semibold text-foreground">02 · Components</p><p className="mt-1 text-[9px] text-muted-foreground">Registered implementation units</p>{developerPipeline.components.length ? developerPipeline.components.map(({ entity, relation }) => <p key={entity.id} className="mt-2 text-[10px] text-foreground">{entity.name} <span className="text-[9px] text-muted-foreground">· {relation}</span></p>) : <p className="mt-2 text-[10px] text-muted-foreground">No linked component nodes</p>}</div>
                <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-[10px] font-semibold text-foreground">03 · Dependencies</p><p className="mt-1 text-[9px] text-muted-foreground">What the flow relies on</p>{developerPipeline.dependencies.length ? developerPipeline.dependencies.map(({ entity }) => <p key={entity.id} className="mt-2 text-[10px] text-foreground">{entity.name}</p>) : <p className="mt-2 text-[10px] text-muted-foreground">No linked dependency nodes</p>}</div>
                <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-[10px] font-semibold text-foreground">04 · Expected impact</p><p className="mt-1 text-[9px] text-muted-foreground">Registered downstream areas</p>{(workflow.impacts || []).length ? workflow.impacts.map((impact) => <p key={impact} className="mt-2 text-[10px] text-foreground">{impact}</p>) : <p className="mt-2 text-[10px] text-muted-foreground">No impact mapping registered</p>}</div>
              </div>
              {verifiedImplementationTraces[workflowKey] && <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/[0.035] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">{verifiedImplementationTraces[workflowKey].label}</p><span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">SOURCE CHECKED</span></div>
                <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{verifiedImplementationTraces[workflowKey].note}</p>
                <div className="mt-3 space-y-2">
                  {verifiedImplementationTraces[workflowKey].stages.map((stage, index) => <div key={stage.title} className="flex gap-2.5 rounded-lg border border-border bg-background p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-[10px] font-bold text-blue-700 dark:text-blue-300">{String(index + 1).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-[11px] font-semibold text-foreground">{stage.title}</p><span className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">{stage.kind}</span></div><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{stage.detail}</p><p className="mt-1 text-[10px] leading-4 text-foreground">{stage.evidence}</p></div>
                  </div>)}
                </div>
                <div className="mt-3 rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-semibold text-foreground">Registered database tables</p><div className="mt-2 space-y-1">{verifiedImplementationTraces[workflowKey].tables.map((group) => <p key={group} className="break-words font-mono text-[9px] leading-4 text-muted-foreground">{group}</p>)}</div></div><div className="mt-3 rounded-xl border border-sky-500/20 bg-sky-500/[0.035] p-3"><p className="text-[10px] font-semibold text-foreground">Verified Master Admin frontend routes</p><p className="mt-1 text-[9px] leading-4 text-muted-foreground">Routes are nested under ProtectedRoute + MasterAdminRoute. Pages use apiRequest, which forwards the signed-in access token through secureApiRequest.</p><div className="mt-2 space-y-2">{verifiedImplementationTraces[workflowKey].frontendFlows.map((flow) => <div key={flow.title} className="rounded-lg border border-border bg-background p-2.5"><div className="flex flex-wrap items-center gap-2"><p className="text-[10px] font-semibold text-foreground">{flow.title}</p><span className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">{flow.route}</span></div><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{flow.page}</p><p className="mt-1 break-words font-mono text-[9px] text-muted-foreground">{flow.api}</p><p className="mt-1 text-[9px] leading-4 text-muted-foreground">{flow.note}</p></div>)}</div><p className="mt-2 break-all font-mono text-[9px] text-muted-foreground">Route guard: frontend/src/routes/index.jsx · Navigation: frontend/src/config/adminNavigation.js · API transport: frontend/src/lib/apiClient.js</p></div>
                <div className="mt-3 rounded-xl border border-teal-500/20 bg-teal-500/[0.035] p-3"><p className="text-[10px] font-semibold text-foreground">Master Admin operational lanes</p><div className="mt-2 grid gap-2 md:grid-cols-3">{verifiedImplementationTraces[workflowKey].adminSubflows.map((flow) => <div key={flow.title} className="rounded-lg border border-border bg-background p-2.5"><p className="text-[10px] font-semibold text-foreground">{flow.title}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{flow.source}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{flow.service}</p><p className="mt-1 text-[9px] leading-4 text-muted-foreground">{flow.note}</p></div>)}</div>
                  <p className="mt-3 text-[10px] font-semibold text-foreground">Admin actions supported by the API</p><div className="mt-2 space-y-2">{verifiedImplementationTraces[workflowKey].adminActions.map((action) => <div key={action.title} className="rounded-lg border border-border bg-background p-2.5"><p className="text-[10px] font-semibold text-foreground">{action.title}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{action.route}</p><p className="mt-1 text-[9px] leading-4 text-muted-foreground">{action.actions}</p></div>)}</div>
                </div>
              </div>}
              {!verifiedImplementationTraces[workflowKey] && <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-2 text-[10px] leading-4 text-muted-foreground">Source file → function/service → database table mappings are not yet registered per workflow. We should add those only after tracing the real implementation, rather than guessing from component labels.</p>}

            </div>
            <TaskList items={developerTasks} tone={tone} numbered />
          </div>}
          {activePerspective === "ai" && <div className="space-y-3">
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5"><p className="text-xs font-semibold text-foreground">Aether uses Admin's data through connected capabilities</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">The sequence below describes how Aether handles this workflow. It does not imply that every step is autonomous or currently enabled; execution still depends on real APIs, permissions and assigned resources.</p></div>
            <TaskList items={aiTasks} tone={tone} numbered />
            {verifiedImplementationTraces[workflowKey]?.aiBoundary && <div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.035] p-3.5"><p className="text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">Verified AI integration boundary</p><p className="mt-1 text-[10px] leading-5 text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiBoundary}</p></div>}<div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.035] p-3.5"><p className="text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">{verifiedImplementationTraces[workflowKey].aiIntegration.title}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiIntegration.api}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiIntegration.source}</p><p className="mt-1 text-[10px] leading-5 text-foreground">{verifiedImplementationTraces[workflowKey].aiIntegration.evidence}</p><p className="mt-1 text-[9px] leading-5 text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiIntegration.ui}</p><p className="mt-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-2 text-[10px] leading-5 text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiIntegration.boundary}</p></div><div className="rounded-xl border border-border bg-background p-3.5"><p className="text-[10px] font-semibold uppercase tracking-wider text-foreground">{verifiedImplementationTraces[workflowKey].aiPipeline.title}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiPipeline.source}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">Runtime: {verifiedImplementationTraces[workflowKey].aiPipeline.runtime}</p><div className="mt-3 space-y-2">{verifiedImplementationTraces[workflowKey].aiPipeline.stages.map((stage,index)=><div key={stage.name} className="flex gap-2"><div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-500/10 text-[9px] font-semibold text-violet-700 dark:text-violet-300">{index+1}</div><div className="min-w-0 flex-1"><p className="text-[10px] font-semibold text-foreground">{stage.name}</p><p className="mt-0.5 break-words font-mono text-[9px] text-muted-foreground">{stage.source}</p><p className="mt-0.5 text-[9px] leading-4 text-muted-foreground">{stage.result}</p></div></div>)}</div><div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-2.5"><p className="text-[9px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">Verified integration gap</p><p className="mt-1 text-[10px] leading-5 text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiPipeline.gap}</p></div><div className="mt-2 rounded-lg border border-sky-500/20 bg-sky-500/[0.035] p-2.5"><p className="text-[9px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">Proposed next connection</p><p className="mt-1 text-[10px] leading-5 text-muted-foreground">{verifiedImplementationTraces[workflowKey].aiPipeline.next}</p></div></div>
            {adminAiMapping?.authority && <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">Authority & approval boundary</p><p className="mt-1 text-[11px] leading-5 text-foreground">{adminAiMapping.authority}</p></div>}
          </div>}
        </div>
        <aside className="space-y-3">
          <div className="rounded-xl border border-border bg-muted/25 p-3.5">
            <div className="flex items-center gap-2"><Layers3 className="h-4 w-4 text-muted-foreground" /><p className="text-xs font-semibold text-foreground">Workflow foundations</p></div>
            <div className="mt-3 space-y-2">
              <div><p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Components</p><p className="mt-1 text-[10px] leading-4 text-foreground">{(workflow.components || []).join(" · ") || "Not listed"}</p></div>
              <div><p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Entrypoints</p><p className="mt-1 break-all text-[10px] leading-4 text-foreground">{(workflow.entrypoints || []).join(" · ") || "Not listed"}</p></div>
              <div><p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Dependencies</p><p className="mt-1 text-[10px] leading-4 text-foreground">{(workflow.dependencies || []).join(" · ") || "Not listed"}</p></div>
            </div>
          </div>
          {activePerspective === "developer" && developmentTasks?.length > 0 && <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Existing proposed backlog</p><p className="mt-1 text-xs text-foreground">{developmentTasks.length} development proposals already mapped for this workflow.</p></div>}
          {activePerspective === "admin" && <div className="rounded-xl border border-border bg-card p-3"><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-teal-600" /><p className="text-xs font-semibold text-foreground">Admin responsibility</p></div><p className="mt-1.5 text-[10px] leading-5 text-muted-foreground">Maintain correct project data and its relationships. Admin data is a knowledge/context source for Aether—not a replacement for Aether's own execution flow.</p></div>}
          {activePerspective === "ai" && <div className="rounded-xl border border-border bg-card p-3"><div className="flex items-center gap-2"><Braces className="h-4 w-4 text-violet-600" /><p className="text-xs font-semibold text-foreground">Resource resolution</p></div><p className="mt-1.5 text-[10px] leading-5 text-muted-foreground">If a required model, provider, utility, tool or setup is missing, Aether raises a Resource Collection Request for Admin and resumes only after the resource is actually available and authorized.</p></div>}
        </aside>
      </div>
    </div>

    <div className="mt-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Interconnected architecture</p><h4 className="mt-1 text-sm font-semibold text-foreground">This workflow does not work alone</h4></div><span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[10px] text-muted-foreground"><ArrowLeftRight className="h-3 w-3" /> Shared dependencies</span></div>
      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Connections below are derived from shared registered components and dependencies. Select another workflow to follow the connection.</p>
      {related.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{related.slice(0, 9).map(({ workflow: item, via }) => <button key={item.id} type="button" onClick={() => onSelectWorkflow?.(item.id)} className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background p-3 text-left transition hover:border-emerald-500/40 hover:bg-muted/30"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><GitBranch className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-foreground">{item.name}</span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">Connected via {via}</span></span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></button>)}</div> : <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">No direct shared component/dependency links are registered yet. This is an architecture mapping gap, not proof that the workflows are unrelated.</p>}
    </div>
    <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Design mapping · Workflow key: {workflowKey}. Proposed actions are not persisted Task Management records and do not grant execution permissions.</p>
  </section>;
}
