# Master Admin Classification Data Domain Screen Mapping

## 1. Purpose and scope

This document completes the next Workflow Management design layer: the Master Admin-owned Human Activity / Classification data journey and its handoff to Developer implementation and Aether AI consumption.

It is **design documentation only**. It does not change pages, routes, APIs, database schemas, generated records, permissions or runtime behavior.

## 2. Correct domain model — four types, twenty management definitions

The current classification module README defines four foundation Classification Types and twenty Management Definitions. The twenty entries are **not twenty independent top-level Classification Types**.

| Parent Classification Type | Management Definitions | Admin's knowledge responsibility |
|---|---|---|
| Human Identity | Profession, Role, Designation, Skill, Expertise | Describe who performs work, the function/title they hold and the capabilities they possess. |
| Work | Category, Responsibility, Department, Business, Industry | Describe the work domain, accountability, organisational context and market context. |
| Purpose & Requirement | Requirement, Goal, Objective, Project, Client | Describe why work exists, what outcome is desired, constraints and stakeholder context. |
| Execution | Process, Workflow, Location, Resource, Tool | Describe how work is performed and the context/capabilities used to perform it. |

### Registry and record layers

1. **Classification Type Registry:** defines the parent type (type key, description, dimension, purpose, hierarchy/relationship support and lifecycle).
2. **Management Definition Registry:** defines each collection under a parent type; its definition, purpose, scope, attributes, relationships, generation rules, validation rules and AI instructions. Foundation definitions are generated as drafts and activated/archived by Master Admin.
3. **Classification Value Records:** actual reusable entries such as “Software Developer”, “Backend Development”, “Incident Response” or “Cloud Infrastructure”. These are not Management Definitions.
4. **Relationships:** connect records across compatible management domains, without inventing record IDs or automatically linking unsupported matches.
5. **Task ↔ Classification Links:** explicit references attached to a task. Aether execution consumes only active, visible and domain-compatible linked records as bounded context.

The source also documents generic registry types and a generic values table for future extensibility. The current twenty foundation definitions continue to use their existing dedicated record tables and APIs. Keep this distinction visible in the architecture map; do not imply that every new registry type automatically has the same legacy page or API.

## 3. Master Admin screen journey

### Entry and navigation

- Classification Type Registry: `/admin/human-activity/classification-types`
- Management Collections: `/admin/human-activity/classifications`
- Profession records: `/admin/human-activity/professions`
- Other management record pages: `/admin/human-activity/:managementKey` for the explicitly supported management keys.
- Task links and classification context: Task Management / Manage Classifications interaction.

### Proposed information architecture

```text
Human Activity Knowledge
  ├─ 1. Classification Type Registry
  │    ├─ Browse / search / filter
  │    ├─ Generate type definitions (AI) or create manually
  │    ├─ Inspect definition and dimension
  │    └─ Draft → Active → Archived
  │
  ├─ 2. Management Collections
  │    ├─ Select parent Classification Type
  │    ├─ View required / created / remaining definitions
  │    ├─ Generate missing Management Definitions
  │    └─ Inspect → Draft → Activate / Archive
  │
  ├─ 3. Management Records
  │    ├─ Choose one of the twenty Management Definitions
  │    ├─ Browse / search / filter records
  │    ├─ Create / edit / archive / reactivate
  │    ├─ Generate records with domain specification
  │    ├─ Review record quality and duplicates
  │    └─ Inspect / create supported relationships
  │
  └─ 4. Aether Context & Task Links
       ├─ View compatible classification records
       ├─ Review suggestions for a task
       ├─ Explicitly link / change relationship / archive link
       └─ Inspect which linked context Aether may consume
```

This is a conceptual navigation hierarchy. It does not assert that every node is currently a separate route or page.

## 4. Twenty management-domain screen mapping

The record pages share a common screen pattern, with domain-specific fields, generation rules and relationship targets.

| # | Management | Parent | What Admin curates | Key relationship directions supported by source policy |
|---:|---|---|---|---|
| 1 | Profession | Human Identity | Reusable occupations and professional disciplines | Industry, Role, Designation, Skill, Expertise, Department, Category |
| 2 | Role | Human Identity | Work function, ownership and decision scope | Profession, Designation, Responsibility, Skill, Department, Process, Tool |
| 3 | Designation | Human Identity | Recognised job title / career designation | Role, Profession, Department |
| 4 | Skill | Human Identity | Assessable capability and observable application | Profession, Role, Expertise, Tool |
| 5 | Expertise | Human Identity | Deeper specialist knowledge area and scope | Profession, Skill, Industry, Category |
| 6 | Category | Work | Work-domain grouping | Responsibility, Process, Workflow, Industry, Department |
| 7 | Responsibility | Work | Accountability and expected outcome | Role, Department, Process, Goal, Objective, Skill |
| 8 | Department | Work | Organisational function / service boundary | Role, Designation, Responsibility, Business, Industry, Process, Tool, Resource |
| 9 | Business | Work | Business entity/type or service model, without fabricated real identities | Industry, Department, Client, Project, Process, Resource, Tool, Location |
| 10 | Industry | Work | Industry, sector and subsector taxonomy | Profession, Business, Skill, Expertise, Category |
| 11 | Requirement | Purpose & Requirement | Need, constraint and verifiable acceptance condition | Goal, Objective, Project, Process, Workflow, Resource, Tool |
| 12 | Goal | Purpose & Requirement | Desired outcome and measurable impact | Objective, Project, Requirement, Process |
| 13 | Objective | Purpose & Requirement | Specific measurable result contributing to a goal | Goal, Project, Requirement, Process, Workflow |
| 14 | Project | Purpose & Requirement | Reusable project context, scope and outcome; avoid fabricated real projects | Client, Goal, Objective, Requirement, Role, Responsibility, Process, Workflow, Resource, Tool, Location |
| 15 | Client | Purpose & Requirement | Client/stakeholder segment or context; do not fabricate personal contact details | Business, Project, Requirement, Goal |
| 16 | Process | Execution | Repeatable activity with trigger, owner, controls and outcome | Role, Responsibility, Department, Workflow, Tool, Resource, Requirement, Objective |
| 17 | Workflow | Execution | End-to-end ordered execution stages and handoffs | Process, Role, Responsibility, Tool, Resource, Location, Requirement |
| 18 | Location | Execution | Physical/virtual location type or context; no invented addresses | Business, Department, Project, Resource, Workflow |
| 19 | Resource | Execution | People capacity, compute, storage, data, environment, license or capability | Project, Process, Workflow, Department, Tool, Location |
| 20 | Tool | Execution | Real tool, platform or application and its primary purpose | Skill, Role, Process, Workflow, Project, Resource, Department |

**Relationship note:** this matrix is a summary of the current source policy's allowed target map. It is not a mandate that every record must have every relationship. Relationships should be created only when a valid target record exists and the relationship is meaningful.

## 5. Shared Management Record screen template

Each record page should be understood as the following regions:

1. **Domain header:** Management name, parent type, definition, scope and lifecycle.
2. **Record toolbar:** search, status filter, create, generate, refresh.
3. **Record list:** name, code (when supported), description, source, status and relevant metadata.
4. **Record detail:** full description, domain, attributes and provenance.
5. **Create/Edit form:** fields validated against that Management Definition's attributes and rules.
6. **AI generation workspace:** domain, count, instruction, scope, required/optional fields, quality rules and relationship instructions.
7. **Relationship explorer:** supported target domains, existing links, add/remove/archive relationship actions where supported.
8. **Task usage:** tasks that explicitly reference the record, with relationship type and task context.
9. **Lifecycle and evidence:** active/archived state, source (manual/AI/import/integration), created/updated metadata and validation outcomes.

### Common UI states

- Loading / refreshing.
- Empty collection (no records yet).
- No search results.
- Draft / active / archived filter.
- Create / edit form open.
- AI generation running with progress.
- Generation completed with saved / skipped / duplicate counts.
- Validation error / provider unavailable.
- Relationship target unavailable or incompatible.
- Archive confirmation and success/error.
- Task-link list loading / empty / failed.

The UI should clearly distinguish an empty data collection from an inactive Management Definition: an inactive parent definition should not be treated as an available Aether context source.

## 6. AI generation journey for classification records

Current source pages show configurable AI generation rather than a single generic Generate button.

```text
Admin selects Management
   ↓
Choose domain context (Personal / Professional / IT)
   ↓
Review scope and generation instructions
   ↓
Set count + required/optional fields
   ↓
Set quality and relationship instructions
   ↓
Main AI generates candidate records
   ↓
Validate schema, scope, duplicates and relationships
   ↓
Save valid records; report saved / skipped / linked counts
   ↓
Refresh list and inspect generated records
```

### Guardrails to show in the design

- Personal / Professional / IT are generation contexts, not additional Classification Types.
- Professional generation must cover all industries, not only IT.
- IT generation must remain within the IT domain and use accurate technology terminology.
- Do not fabricate real people, companies, clients, addresses, credentials, secrets, standards or record IDs.
- Distinguish similar concepts (e.g. Profession vs Role vs Designation vs Skill vs Expertise; Process vs Workflow vs Task).
- Existing records must not be overwritten by bulk generation.
- Duplicates/invalid candidates should be skipped or reported; no silent merge.
- Relationships may only be created against valid, existing and policy-compatible records.
- AI-generated definitions and records must display provenance and actual lifecycle state.

## 7. Relationship architecture — how the four groups connect

The classification data is a connected knowledge graph, not four isolated lists.

### Human Identity → Work

People and capabilities connect to the work context:
- Profession ↔ Industry / Role.
- Role ↔ Responsibility / Department.
- Skill ↔ Profession / Role / Tool.
- Expertise ↔ Skill / Industry.
- Department ↔ Business / Industry.

### Work → Purpose & Requirement

Work context connects to outcomes and stakeholder needs:
- Responsibility ↔ Goal / Objective.
- Business ↔ Client / Project.
- Industry ↔ Profession / Category.
- Requirement ↔ Goal / Objective / Project.

### Purpose & Requirement → Execution

Desired outcomes become executable:
- Goal ↔ Objective / Project / Requirement.
- Project ↔ Process / Workflow / Resource / Tool / Location.
- Requirement ↔ Process / Workflow / Resource / Tool.
- Client ↔ Business / Project.

### Execution → Human Identity and Work (feedback loop)

Execution is connected back to who owns and performs it:
- Process ↔ Role / Responsibility / Department.
- Workflow ↔ Process / Role / Responsibility.
- Resource ↔ Department / Project / Tool.
- Tool ↔ Skill / Role / Process.
- Location ↔ Business / Department / Project.

The graph must display direction and relationship label. A relationship should not be inferred from a similar name alone.

## 8. Developer perspective — implementation trace required

For each Admin record journey, Workflow Management should show a source trace across these layers:

| Layer | What must be mapped | Current evidence anchor |
|---|---|---|
| Route / page | route template, actual page and Admin shell | React Router and human-activity pages |
| Navigation | menu grouping, visible/hidden/planned status | `frontend/src/config/adminNavigation.js` and AdminSidebar |
| UI state | filters, form state, generation progress, task-link state | record page component hooks and handlers |
| API client | request method/path and user action that invokes it | `apiRequest` call sites in page |
| API route | route mount, middleware, authorization | classification-management module routers |
| Application service | validation, generation, status and relationship rules | classification management / registry services |
| Repository | query and persistence boundary | classification repositories |
| Data model | dedicated legacy tables vs generic type values | Supabase model registration and schema |
| AI integration | Main AI input, schema validation, generation output | generation service and prompt builders |
| Task integration | explicit task link and context handoff | task classification link service and Aether execution pipeline |
| Tests | validation, ownership, archive and generation behavior | classification test suite |

### Keep backend usage justified

- Search/filter/form previews are frontend state unless shared persistence or server-side validation is required.
- Persisted classification records, registry status, relationships and task links require the existing backend contracts.
- AI generation and validation use server-side Main AI orchestration.
- Authorization, visibility and domain compatibility must be enforced server-side; frontend filtering is not security.
- Do not add a new table or API merely to make the architecture diagram look complete. Reuse current tables and contracts where they satisfy the requirement.

## 9. Aether AI perspective — context consumption

The Admin record catalogue does not automatically become prompt context in full.

### Verified current handoff

1. Admin maintains classification definitions and records.
2. Task Management lets a task have explicit classification links.
3. Aether execution loads the current task's linked classifications.
4. The link service checks task ownership, record visibility/status and domain compatibility.
5. Only bounded reference information is added to task understanding/planning context.
6. Suggested classification matches remain suggestions until explicitly reviewed and linked.

### AI context flow

```text
Admin classification record
   ↓
Active + visible + compatible record
   ↓
Task Management suggests or Admin/user selects a relationship
   ↓
Explicit task ↔ classification link
   ↓
Aether loads allowed links for this task
   ↓
Bounded reference context (not instructions / not permissions)
   ↓
Task Understanding → Analysis → Decomposition → Planning
```

### AI boundaries

- Classification data is contextual reference, not an instruction that overrides the user's task.
- Aether must not consume archived, hidden, inaccessible or incompatible records.
- Aether must not silently attach suggestions.
- Aether must not treat a classification label as proof that a capability/resource exists.
- Admin's master data and Aether's runtime task context remain separately owned and auditable.

## 10. Workflow Management visualization proposal

### Overview screen

Show four large connected domain groups with the twenty Management Definitions inside them. Each group should show:
- purpose and count;
- active/draft/archived definition status;
- records per definition where available;
- relationship density and unresolved links where measurable;
- Aether consumers (task generation, task context, execution planning);
- source/evidence status.

### Selected management detail

Selecting one management opens a side detail / full detail panel:
- **Admin lens:** definition, records, generation and lifecycle actions.
- **Developer lens:** route → component → API → service → repository → data model → tests.
- **Aether lens:** context consumers, task links, allowed context and downstream stages.
- **Connections:** incoming/outgoing relationships and dependent workflows.

### Cross-domain graph

Provide filters for:
- Parent type.
- Management definition.
- Record relationship.
- Admin / Developer / Aether lens.
- Active / Draft / Archived.
- Aether consumer workflow.

Use solid edges for source-verified persisted relationships, dashed edges for proposed/optional links, and dotted edges for unresolved or unverified links. Never style a proposed edge as an existing database relationship.

## 11. Known gaps and next verification

1. Reconcile every route-backed record page and its form fields against the corresponding backend schema.
2. Verify which of the twenty record pages use generic shared components versus dedicated forms.
3. Map relationship creation/edit/archive UI and API behavior for all twenty domains.
4. Verify whether all record pages expose task-link inspection or only selected pages.
5. Map type and Management Definition activation gates to the record generation UI.
6. Verify backend authorization and visibility for every operation.
7. Add evidence for data quality metrics and relationship integrity only if actual APIs/data support them.
8. Reconcile generic registry type-value journeys separately from the twenty foundation managements.

## 12. Completion checklist

- [x] Four parent Classification Types distinguished from twenty Management Definitions.
- [x] All twenty Management Definitions mapped to their parent and curation purpose.
- [x] Shared Admin record screen template defined.
- [x] Personal / Professional / IT generation journey and guardrails mapped.
- [x] Cross-domain relationship map summarized from source policy.
- [x] Developer source-trace layers defined.
- [x] Aether task-context handoff and explicit-link boundary documented.
- [ ] Every page field and action reconciled against its backend contract.
- [ ] Every relationship operation verified across all twenty domains.
- [ ] Data quality / relationship health UI evidence verified.

**Completion boundary:** this is a source-informed Workflow Management design artifact. It is not a statement that every screen, field, relationship or backend operation is complete, and it does not authorize implementation.
