# Aether Resource, Provider & Execution Capability Screen Mapping

## 1. Purpose and scope

This is the next Workflow Management design artifact. It maps how Master Admin curates providers, models and reusable execution resources; how Developer-owned system layers expose and secure them; and how Aether discovers, resolves and uses them for task execution.

**Design only:** no runtime code, route, API, database schema, provider credential or task behavior is changed by this document. Existing source behavior is marked Verified; proposed presentation or extensions are marked Proposed / Gap.

## 2. Resource architecture — separate the concepts

Do not collapse these into one generic “resource” screen.

| Layer | Meaning | Owner / purpose |
|---|---|---|
| Provider Registry | Provider identity, slug, type, website/docs and lifecycle metadata | Master Admin maintains the ecosystem catalogue. |
| Managed Provider | Provider enabled/configured within the managed AI system | Master Admin controls activation and operational readiness. |
| Model Registry | Models associated with providers, model keys, display names, configuration and enabled state | Master Admin maintains model inventory. |
| Provider Integration | SDK/adapter, API configuration, credential references and integration status | Admin configures; backend protects secrets and adapters. |
| Provider Health | Connection/model tests, runtime eligibility, health, quota and usage | Admin monitors and decides activation. |
| Execution Resource Library | AI functionalities, tools, APIs, libraries, knowledge sources, environments and infrastructure | Admin publishes reusable non-provider resources for task use. |
| Task Resource Assignment | A task-specific selected provider/model or resource reference, primary selection and configuration | Task owner / authorized workflow selects resources for a task. |
| Resource Collection Request | Aether's structured request for a missing capability/resource | Aether requests; Master Admin collects/configures and marks Done or Cancel. |
| Runtime Adapter / Resolver | Secure executable integration and capability routing | Developer builds and maintains; Aether invokes through contracts. |

**Important distinctions**
- Provider is not a model. A model belongs to a provider.
- A provider/model catalogue record is not automatically a runnable runtime adapter.
- A resource library entry is not proof that an execution adapter exists or is enabled.
- Task assignment is not the same as global Admin publication.
- Main AI is Aether's independent core/default execution path; task-assigned resources are optional task-level choices and must not be prerequisites for Main AI itself.

## 3. Verified Master Admin screens and routes

### Provider Management

Base route: `/admin/provider-management`

Section routes:
- `/admin/provider-management/providers`
- `/admin/provider-management/discovery`
- `/admin/provider-management/models`
- `/admin/provider-management/integration`
- `/admin/provider-management/operations`

Verified page: `frontend/src/features/provider-management/pages/ProviderManagementPage.jsx`

Current screen journey:
1. Discover providers with AI suggestions or add provider manually.
2. Review provider details in the registry.
3. Register managed provider separately where needed.
4. Configure models and model catalogue.
5. Configure SDK/API/credential integration.
6. Test connection and model availability.
7. Review health, usage, quota and runtime mapping.
8. Enable/activate only after required checks and permissions.

The page uses provider registry endpoints such as `/provider-registry`, `/provider-registry/regenerate/preview`, and `/provider-registry/:id/register-managed`. Model management uses `/admin/provider-management/models...` endpoints. Exact backend route authorization and every model action still require a separate route-by-route verification pass.

### Provider Setups

Route: `/admin/provider-setups`

Verified page: `frontend/src/features/provider-setups/pages/ProviderSetupsPage.jsx`

This is a setup/integration diagnostic workspace with provider setup inventory, environment/configuration checks and explicit connection/embedding tests. Treat it as a provider-specific setup surface, not the canonical provider/model registry. Its visible setup examples include Gemini, Groq, NVIDIA NIM and Cohere; setup metadata and actual runtime provider support must be reconciled before presenting any provider as active.

### Execution Resource Library

Route template: `/admin/human-activity/resources/:resourceType`

Verified page: `frontend/src/features/human-activity/pages/TaskResourceCatalogPage.jsx`

Verified resource categories and route keys:

| Route key | Resource type | Purpose |
|---|---|---|
| `ai-functionalities` | `AI_FUNCTIONALITY` | Reusable AI abilities/capabilities |
| `tools` | `TOOL` | External or local tools |
| `apis` | `API` | API endpoints and services |
| `libraries` | `LIBRARY` | Libraries, SDKs and frameworks |
| `knowledge-sources` | `KNOWLEDGE_SOURCE` | Documents, repositories and reference sources |
| `environments` | `ENVIRONMENT` | Development/staging/production environments |
| `infrastructure` | `INFRASTRUCTURE` | Runtime, compute, storage and infrastructure |

Current page behavior includes list, create, edit, enable/disable and archive operations via the task resource catalog API. Resource entries include key, display name, description, capabilities and configuration. Execution configuration is available for supported adapter types; the existence of a catalogue record alone does not guarantee a compatible executor.

### Resource Collection Requests

Route: `/admin/human-activity/resource-collection`

Verified page: `frontend/src/features/approvals/pages/ResourceCollectionRequestsPage.jsx`

Current visible lifecycle is exactly:
- `PENDING_APPROVAL` (shown as Pending)
- `DONE`
- `CANCELLED`

The page states that no resource verification or health testing is required in this request workflow. Admin reads requests, opens details and performs only Mark as Done or Cancel Request. This matches the required simple Admin action model; resource setup/testing happens in its relevant catalogue/provider workflow, not as an extra request verification lifecycle.

## 4. Master Admin screen journey

```text
Resource & Provider Workspace
  ├─ A. Provider Ecosystem
  │    ├─ Discover / Add Provider
  │    ├─ Review Provider Registry
  │    ├─ Register Managed Provider
  │    ├─ Manage Models
  │    ├─ Setup SDK / API / Credentials
  │    └─ Test → Health / Usage / Quota → Activation
  │
  ├─ B. Execution Resource Library
  │    ├─ AI Functionalities
  │    ├─ Tools
  │    ├─ APIs & Services
  │    ├─ Libraries & Frameworks
  │    ├─ Knowledge Sources
  │    ├─ Environments
  │    └─ Infrastructure
  │
  ├─ C. Resource Collection Requests
  │    ├─ Pending request queue
  │    ├─ Request detail: task / capability / reason / priority
  │    └─ Done OR Cancel
  │
  └─ D. Task Resource Assignment (Task Management / Task AI)
       ├─ Select eligible provider/model
       ├─ Select published resource library item
       ├─ Configure task-level assignment
       └─ Primary assignment / remove assignment
```

The sections remain separate Admin screens with explicit cross-links. A request does not silently create or activate a provider, model or resource.

## 5. Provider and model lifecycle design

### Provider lifecycle

```text
Discover suggestion / Manual add
   ↓
Review provider identity and documentation
   ↓
Provider Registry record
   ↓
Register in Managed Provider inventory (where applicable)
   ↓
Configure integration and credentials safely
   ↓
Add / sync model catalogue
   ↓
Test provider and model
   ↓
Confirm runtime adapter mapping and eligibility
   ↓
Admin activation decision
   ↓
Health / usage / quota monitoring
```

Suggested screen regions:
- Provider identity: name, slug, company, provider type, website and documentation.
- Lifecycle/provenance: lifecycle status, source verification status and source.
- Model inventory: provider association, model key, display name, version and configuration.
- Integration: SDK/adapter, API base URL, credential status, setup notes.
- Operations: connection tests, model tests, health, runtime mapping, usage and quota.
- Governance: enable/disable, activation audit, change history and warnings.

### Model eligibility rule

A model is not task-assignable merely because it appears in a catalogue. The task assignment service checks that the model is eligible through runtime mapping (enabled, successfully tested and mapped to a runtime adapter). UI should show each stage distinctly:
- Catalogued
- Configured
- Enabled
- Tested
- Runtime-mapped
- Eligible for task assignment

Only show “Eligible” when the backend confirms it.

## 6. Execution Resource Library screen template

Shared layout:
1. Category header with purpose and resource type.
2. Resource list/search and status filter.
3. Create/edit resource form.
4. Capability tags and description.
5. Configuration panel (structured JSON/configuration fields, not arbitrary secret display).
6. Execution adapter/operation panel, only for supported resource types.
7. Enable/disable and archive actions.
8. Usage/assignment references where a backend contract exists.
9. Source, owner, sharing and lifecycle metadata.

### Resource sharing boundary

Current task assignment code accepts an owner's own active resource or an explicitly published Master Admin resource. Admin sharing is stored in existing resource configuration metadata and requires:
- active Master Admin ownership;
- active, non-archived resource;
- explicit sharing enabled;
- audience set to `ALL_TASK_OWNERS`.

A task assignment records provenance. Do not imply that every Admin catalogue entry is globally visible by default.

### Resource categories — what each screen should communicate

| Category | Admin curates | Aether may use for |
|---|---|---|
| AI Functionality | Named reusable AI capability and capability metadata | Route a task step to an ability when registered and supported |
| Tool | Tool identity, capability and supported operation/configuration | Invoke an available tool adapter |
| API | Service/API reference and capability | Call supported API adapter |
| Library | Library/SDK identity and supported operations | Use supported library adapter |
| Knowledge Source | Document/repository/source and read capability | Retrieve or read reference material |
| Environment | Environment identity and allowed runtime operations | Inspect/use approved environment adapter |
| Infrastructure | Compute/storage/runtime resource and operations | Use approved infrastructure adapter |

Resource types such as `AI_PROVIDER` and `AI_MODEL` are part of task assignment contracts, but provider/model master data is maintained through Provider Management rather than this seven-category resource page.

## 7. Resource Collection Request workflow

### Aether → Admin

Aether resource discovery and resolution may produce one or more missing-resource descriptors. The current service converts those descriptors into existing `ApprovalRequest` records with `requestType = RESOURCE_COLLECTION`. It deduplicates against matching pending requests.

The request should carry:
- requesting task reference (when task-scoped);
- resource type/domain;
- capability required;
- provider/model preference if relevant;
- why the resource is missing;
- description/use cases/relevance/priority;
- safe Admin collection guidance.

Never put API keys, tokens, passwords, private credentials or secret values into the request.

### Admin action

```text
Aether cannot resolve required capability
   ↓
Create / reuse Resource Collection Request
   ↓
Master Admin opens request details
   ├─ Done      → collection work is complete
   └─ Cancel    → request is no longer required / declined
```

Done is a request status only. It must not automatically claim that a resource has been published, shared, assigned or tested. Those are separate operations in the appropriate Provider Management / Resource Library screens.

### Current source alignment and gap

- Verified request service uses existing ApprovalRequest persistence and pending-request deduplication.
- Verified Admin page supports Pending, Done and Cancelled.
- Verified page calls `GET /approvals`, `GET /approvals/:id` and `POST /approvals/:requestId/resource-collection-status`.
- The service's current discovery descriptors include a global resource ecosystem path and task-scoped missing-resource path.
- **Design requirement:** every missing resource family must be representable (provider, model, utility, functionality, tool, API, library, knowledge source, environment, infrastructure, setup/adapter and future types). Keep resourceType/domain extensible; do not hardcode requests to only the current seven library categories.
- Verify backend status authorization and all supported descriptor shapes in a later source-contract pass; do not assume the request page alone proves every possible missing resource type is accepted.

## 8. Aether AI perspective — resource discovery to execution

### Main task execution pipeline

The current pipeline coordinates:
1. Load owned task.
2. Load allowed task classification context.
3. Task Understanding.
4. Task Analysis.
5. Task Decomposition.
6. Execution Planning.
7. Resource Resolution / readiness.
8. Missing-resource request submission when configured.
9. Execute through the existing task execution service.
10. Evidence, verification, result delivery and learning stages when configured.

### Resource resolution model

Aether evaluates:
- task requirements and planned action capability;
- task-specific assigned resources;
- active eligible provider/model choices;
- published/shared resource catalogue items;
- supported runtime adapters and operations;
- configuration and readiness;
- missing capabilities and reasons.

Resolution outcome should be explicit:
- **READY:** all required capabilities resolve.
- **READY_WITH_OPTIONAL_GAPS:** optional capability missing; proceed only if plan allows.
- **BLOCKED:** required capability unavailable; create/reuse Admin request and do not claim the step can execute.
- **USER_SELECTION_UNAVAILABLE:** user explicitly requested a provider/model which is unavailable; do not silently substitute.
- **ASSIGNED_RESOURCE_FAILED:** assigned resource failed; behavior follows task policy and reports the failure/fallback.

### Hybrid resource policy

1. First preference: resources assigned to the task in Admin/Task Management.
2. Then eligible resources explicitly available through the relevant catalog and assignment rules.
3. Main AI remains the universal core/default fallback for AI text generation when no task model is assigned or an ordinary assigned model fails, as the resolver currently specifies.
4. If the user explicitly selects a provider/model and it is unavailable or fails, do not silently switch providers.
5. Missing non-AI capabilities (tools, APIs, libraries, knowledge, environments, infrastructure, utilities/functions and future resource types) must be surfaced as missing requirements and routed to Admin collection requests when required.
6. Never treat Main AI fallback as proof that a missing external tool or execution capability is available.

## 9. Developer perspective — implementation trace

For each workflow node, map the actual source chain:

| Capability | Frontend evidence | Backend evidence | Status of mapping |
|---|---|---|---|
| Provider registry | ProviderManagementPage | provider-registry API/service (full route trace pending) | UI verified; complete backend trace pending |
| Managed providers/models | ProviderModelsPanel | managed provider/model services and runtime model mapping | UI/API call sites verified; every service authorization path pending |
| Provider integration | ProviderIntegrationPanel, credential managers | provider adapters and protected credential storage | UI verified; secret storage implementation needs full trace |
| Provider operations | ProviderHealthPanel | test, health, usage and quota services | UI verified; endpoint-by-endpoint trace pending |
| Provider setup | ProviderSetupsPage | provider setup endpoints | UI verified; static setup inventory must not be mistaken for runtime proof |
| Resource catalogue | TaskResourceCatalogPage | taskResourceCatalogService, TaskResource model/repository | service verified |
| Task resource assignment | TaskAIWorkspacePage | taskResourceAssignmentService, assignment model | service and UI call sites verified |
| Admin resource sharing | TaskAIWorkspacePage / resource library | createAdminResourceSharingPolicy | policy verified |
| Resource collection request | ResourceCollectionRequestsPage | createResourceCollectionRequestService + ApprovalRequest | page and service verified |
| Aether resolution | Resource Execution Planner / AI Execution | createTaskAIResourceResolver and execution pipeline | resolver and pipeline verified |
| Resource adapters | resource catalogue configuration | task resource execution registry and adapters | individual adapter support must be verified per type/operation |

### Backend boundary

Use backend for:
- provider/model registry and runtime eligibility;
- protected credential access and provider calls;
- health/usage/quota telemetry;
- persisted resource catalogue and task assignments;
- resource sharing authorization;
- resource request persistence and Admin status changes;
- execution resolution, adapters, audit and task execution.

Keep transient filters, panels, previews, tabs, local JSON editing drafts and graph interactions in frontend. Reuse current API/service/table boundaries; do not create new schemas/endpoints just to match the diagram.

## 10. Resource assignment screen inside Task Management / Task AI

Current Task AI UI loads:
- task resource assignments;
- eligible AI resource options;
- resource catalogue options;
- resource plan and readiness information.

Proposed detailed layout:
- Task context header (task title, domain, priority).
- Resource plan (required capabilities per step).
- AI model selector (eligible managed models only).
- Non-AI resource selector (active resources available to this task owner, including explicitly shared Admin resources).
- Assignment cards (type, name, owner/source, primary flag, status).
- Per-assignment configuration panel.
- Resource readiness and blocker list.
- “Request missing resource” outcome (Aether-generated request; not a user questionnaire).
- Execution readiness summary and handoff to execution.

Do not merge this screen into Provider Management. Provider Management owns ecosystem records; Task Management owns task-specific selection and assignment.

## 11. Workflow Management visualization

### Whole resource pipeline

```text
MASTER ADMIN
Provider Registry → Managed Provider → Model Catalogue
      ↓                   ↓                ↓
Integration / Credentials → Tests / Health → Runtime Eligibility
      ↓
Execution Resource Library → Publish / Share
      ↓
Resource Collection Requests ← AETHER
      ↓
Done / Cancel
      ↓
Admin publishes/configures resource in correct catalogue
      ↓
TASK RESOURCE ASSIGNMENT
      ↓
AETHER AI
Task Understanding → Analysis → Decomposition → Planning
      ↓
Resource Discovery → Resource Resolution → Readiness
      ├─ Ready → Execute
      └─ Missing → Request Admin → Wait for availability / re-plan
```

### Three independent lenses

- **Master Admin lens:** discover, curate, configure, publish/share, monitor and close requests.
- **Developer lens:** registry contracts, API/service boundaries, secrets, runtime adapters, eligibility, authorization, telemetry and tests.
- **Aether lens:** infer capabilities, discover resources, evaluate constraints, resolve assignments, request gaps, execute and report.

The lenses are separate experiences. The connecting edges represent real contracts and data handoffs, not a merged Admin/Aether UI.

### Visual states

- Solid edge: source-verified current contract.
- Dashed edge: proposed screen or future capability.
- Dotted edge: unresolved/unverified backend contract.
- Red blocker: required capability unavailable.
- Neutral optional gap: non-blocking capability absent.
- Green ready state: backend-confirmed eligible and ready (never inferred by frontend alone).

## 12. Open verification items

1. Trace provider registry endpoints to exact router, authorization middleware, service and repository.
2. Trace managed provider/model lifecycle, activation audit and runtime mapping end-to-end.
3. Verify credential storage and redaction boundaries for every provider setup.
4. Verify health, quota and usage data provenance and freshness.
5. Inspect ResourceCollectionRequestsPage backend status action authorization and ensure only Pending → Done/Cancelled is allowed.
6. Verify each resource type's adapter operations and execution contracts; catalog metadata alone is not execution support.
7. Verify resource sharing rules and whether every relevant resource type can be published.
8. Verify request descriptors for every missing resource family, including providers, models, utilities, setup and adapters.
9. Verify Aether waits/re-plans after a request becomes Done; Done alone must not mark the missing resource available.
10. Verify all resource blockers and fallback reasons appear in Task AI readiness and execution history.
11. Confirm main AI core utilities remain independently available when task-specific resources are absent.

## 13. Completion checklist

- [x] Provider Registry, Managed Provider, Model Registry and runtime eligibility separated.
- [x] Provider Management screens and route families mapped.
- [x] Provider Setups separated from the canonical registry.
- [x] Seven current Execution Resource Library categories mapped.
- [x] Task assignment and Admin resource sharing boundaries documented.
- [x] Resource Collection Requests mapped to Pending → Done / Cancelled.
- [x] Aether resource resolver and Main AI fallback boundaries documented.
- [x] Developer implementation layers and source evidence mapped.
- [ ] Every provider/model API and permission path traced.
- [ ] Every resource adapter and operation verified.
- [ ] All missing resource descriptor types verified end-to-end.
- [ ] Post-Done re-planning and readiness handoff verified.

**Completion boundary:** this document is a source-informed Workflow Management design artifact. It is not an implementation change, and it does not claim unverified provider, adapter, resource or API behavior is complete.
