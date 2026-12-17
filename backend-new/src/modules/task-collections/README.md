# Task Collections

Universal Task Collection Management is the canonical place to collect and manage human work across personal, professional, business, education, technical, creative, administrative and custom domains.

## Scope

- Manual task and collection entry.
- AI-assisted task extraction, classification, deduplication and suggestions.
- Extensible categories and task types; built-in taxonomy is a starter catalogue, not a closed enum.
- Collection ownership and visibility are enforced by the authenticated user and authorization policy.
- Task data is planned for Supabase PostgreSQL. Cross-database identifiers remain scalar values; no database foreign-key constraints are introduced by Sequelize associations.
- Sequelize model registration must never call sync/alter. Schema creation is an explicit migration step.

## Module layers

- api: authenticated REST routes and request/response validation.
- application: collection/task use cases and AI orchestration adapters.
- domain: taxonomy, validation, status transitions and collection policies.
- infrastructure: Supabase Sequelize models, repositories, import adapters and AI adapters.

## Initial taxonomy

See domain/taskCategoryCatalog.js. Categories can be added, renamed, disabled and extended with custom categories without changing the task schema.

## Planned data model

- task_collections: collection identity, owner, description, visibility, lifecycle, source, domain key and optional primary Management record reference.
- task_categories: system/custom category hierarchy.
- task_types: category-bound task type definitions.
- tasks: title, description, collection/category/type references, optional parent_task_id for Subtask hierarchy, status, priority, source and scheduling fields.
- task_tags: collection-scoped reusable labels with create, list, update and soft-archive APIs.
- task_tag_assignments: flexible task labels.
- task_contexts: planned time, timezone, place, purpose, method, recurrence and estimated duration for a task.
- task_activity_logs: append-only actual work events such as started, paused, resumed, completed, notes and manually entered location.
- task_classification_links: many-to-many links from tasks to any of the 20 typed Classification Management record tables; classification IDs are validated by the application layer.
- task_dependencies: task-to-task dependency edges, including blocking and related-task relationships.
- task_assignments: multiple assignees per task with owner, collaborator, reviewer and observer roles.
- task_status_history: append-only status transition history, separate from the current status stored on tasks.
- task_comments and task_activity_logs: collaboration and audit trail.
- task_ai_suggestions: AI proposals with confidence, evidence and review state.

AI output is a proposal by default. Persisting or applying an AI suggestion must pass the same authorization and validation rules as a manual action.

## Collection API

Mounted under the authenticated API prefix at `/task-collections`:

- `GET /` — list the signed-in user's collections; supports `page`, `limit`, `search`, and `status=ACTIVE|ARCHIVED|ALL`.
- `POST /` — create a collection.
- `GET /:id` — retrieve an owned collection.
- `PATCH /:id` — update collection details.
- `DELETE /:id` — archive the collection (soft delete; reversible by setting status to `ACTIVE`).

The first API iteration is owner-scoped. Workspace membership and explicit share-recipient access are intentionally not inferred from the visibility field; those access flows will be added with their membership/share repositories.

## Database setup

Apply `src/database/schema/task_collections.sql` to the Supabase PostgreSQL database before using these endpoints. Runtime model registration does not run `sync()`, `alter`, or implicit schema migrations. If the table is not installed or Supabase is unavailable, the API returns HTTP 503 and the rest of the backend continues to run.

## Category and task type management

Category and task type routes are mounted under the authenticated `/task-collections` prefix:

- `GET /:collectionId/categories` — list built-in and custom categories; first access idempotently seeds the 15 built-in categories for that collection.
- `POST /:collectionId/categories` — create a custom category.
- `PATCH /:collectionId/categories/:categoryId` — update a custom category.
- `DELETE /:collectionId/categories/:categoryId` — archive a custom category. Built-in categories cannot be changed or archived.
- `GET /:collectionId/categories/:categoryId/task-types` — list task types in an active category.
- `POST /:collectionId/categories/:categoryId/task-types` — create a custom task type.
- `PATCH /:collectionId/categories/:categoryId/task-types/:taskTypeId` — update a custom task type.
- `DELETE /:collectionId/categories/:categoryId/task-types/:taskTypeId` — archive a custom task type.

Every operation verifies that the signed-in user owns the collection and that the selected category belongs to that collection. No workspace or cross-user access is inferred from a collection visibility value.

Before enabling category/task-type endpoints, apply `src/database/schema/task_collection_taxonomy.sql` after `src/database/schema/task_collections.sql` to Supabase PostgreSQL. Model registration does not create or alter tables.

## Task management

Tasks are mounted under the authenticated `/task-collections` prefix:

- `GET /:collectionId/tasks` — paginated list; supports `page`, `limit`, `search`, `status`, `priority`, `categoryId`, and `tagIds` (comma-separated or repeated query values; matches tasks with any selected tag).
- `POST /:collectionId/tasks` — create a task with a required category and optional task type.
- `GET /:collectionId/tasks/:taskId` — retrieve a task.
- `PATCH /:collectionId/tasks/:taskId` — partially update task details, category/type, priority, status, and due date.
- `DELETE /:collectionId/tasks/:taskId` — soft archive a task.

Task statuses: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`, `CANCELLED`.
Priorities: `LOW`, `NORMAL`, `HIGH`, `URGENT`.
Sources are assigned by trusted application flows; the manual HTTP API cannot claim an AI/import/integration source. Completing a task sets `completed_at`; reopening it clears that timestamp. All reads and writes verify ownership of the parent collection and ensure category/task-type IDs belong to the same collection.

Apply SQL files to Supabase PostgreSQL in this order:

1. `src/database/schema/task_collections.sql`
2. `src/database/schema/task_collection_taxonomy.sql`
3. `src/database/schema/task_items.sql`
4. `src/database/schema/task_tags.sql`
5. `src/database/schema/task_tag_assignments.sql`
6. `src/database/schema/task_context_and_activity.sql`
7. `src/database/schema/task_ai_autonomy_and_audit.sql`
8. `src/database/schema/task_relationships_and_lifecycle.sql`
9. `src/database/schema/task_dependency_collection_independent_migration.sql` (optional, enables independent and cross-collection dependency links)
10. `src/database/schema/task_domain_hierarchy_migration.sql`

No Sequelize `sync()` or automatic schema alteration is performed.


## Domain and parent-child hierarchy

Human Activity Collections support three independent domains: `personal`, `professional` and `it`. AI collection generation accepts `domain=all|personal|professional|it`; each generated collection is persisted with its domain. Duplicate collection names are checked within a domain, while legacy collections without a domain remain global duplicate matches.

A collection may optionally reference one existing primary Management record using `primary_management_type` and `primary_management_record_id`. The application verifies that the record is active, visible to the authenticated owner and tagged with the same `domainKey` in `attributes_json`. Task-to-Management links are also checked against the collection domain. Existing collections without domain metadata remain readable.

Tasks support nested Subtasks through `parent_task_id`. A parent must be active, owned by the same actor and in the same collection. The service walks the parent chain to reject self-parenting and cycles. Archiving a task does not permanently delete it.

This hierarchy implementation does not add or generate direct User-to-Management or User-to-Task relationship records. Existing owner fields remain for authorization and data isolation; the pre-existing optional Task Assignment feature is separate and unchanged. The hierarchy migration is additive and nullable for existing rows.

Apply `src/database/schema/task_domain_hierarchy_migration.sql` only after the collection, task and classification schemas exist. It has not been auto-executed by the application.

## Tag management

Tags are mounted under the authenticated `/task-collections` prefix:

- `GET /:collectionId/tags` — list tags; supports `search` and `status=ACTIVE|ARCHIVED|ALL`.
- `POST /:collectionId/tags` — create a tag with a name and optional six-digit HEX color and description.
- `PATCH /:collectionId/tags/:tagId` — update tag name, color and description.
- `DELETE /:collectionId/tags/:tagId` — soft-archive a tag.

Tag keys are generated by the backend. The authenticated user and collection ID are never accepted from the request body. Duplicate keys return HTTP 409. All operations verify ownership of an active collection. Task tag assignment endpoints:
- `GET /:collectionId/tasks/:taskId/tags` — list tags assigned to a task.
- `POST /:collectionId/tasks/:taskId/tags/:tagId` — assign an active tag (repeated assignment is idempotent).
- `DELETE /:collectionId/tasks/:taskId/tags/:tagId` — remove a tag assignment.

Assignment verifies ownership of the collection and task and requires the tag to be active in that same collection. Archived or cross-collection tags cannot be assigned. Apply `src/database/schema/task_tag_assignments.sql` after `task_items.sql` and `task_tags.sql` to Supabase.



## AI autonomous task actions

The module now includes a server-side AI task action executor for structured `CREATE`, `UPDATE` and `DELETE` actions. It delegates mutations to the existing owner-scoped task service; the model never supplies the authenticated user identity. `DELETE` is implemented only as a soft archive.

Execution is deny-by-default and requires all of the following on every action:
- A persisted user autonomy setting with `enabled=true`.
- The specific `create`, `update` or `delete` switch enabled.
- A durable `ATTEMPTED` audit event before the task mutation.
- The authenticated user's ownership of the collection and task, enforced by the existing application services.

The executor is exposed by `createTaskCollectionRuntime` when its required task, settings and audit services are available. Missing autonomy settings fail closed. Management AI does not require separate Roles & Permissions entries.

Main AI structured action endpoint:
- `POST /task-collections/ai-actions` — accepts `{ "instruction": "...", "collectionId": 123 }`; the signed-in actor is always taken from `req.auth`, never from the request body or model output.
- The planner loads the user's active categories and up to 100 owned tasks through existing owner-scoped services before asking Main AI for one structured action.
- Main AI may return a clarification question instead of executing. UPDATE and DELETE targets must match a task in the owned candidate list; the task service checks ownership again during mutation.
- CREATE must select a category from the supplied active category list. Task validation remains in the existing task service.
- Malformed model output, unsupported fields, unknown task IDs, disabled autonomy or audit failures block execution.

Authenticated user settings API:
- `GET /task-collections/ai-autonomy/settings` — read the signed-in user's settings (a missing row returns disabled defaults).
- `PATCH /task-collections/ai-autonomy/settings` — update only `enabled` and the supported boolean action switches. The authenticated user ID is always taken from the session; clients cannot choose another user's ID.

Example body:
```json
{
  "enabled": true,
  "actions": {
    "create": true,
    "update": true,
    "delete": false,
    "deleteRequiresConfirmation": true
  }
}
```

These settings are the control surface for AI use in Human Activity Management. No separate AI Roles & Permissions setup is required. Authentication and collection/task ownership checks remain mandatory. The executor is available from the runtime for trusted Main AI orchestration; it is deliberately not exposed as a public client endpoint.

Apply `src/database/schema/task_ai_autonomy_and_audit.sql` to Supabase PostgreSQL after `task_collections.sql` and `task_items.sql`. A missing settings row means autonomy is disabled. The audit table stores action metadata and outcomes, not raw AI prompts or task payloads.

## Human Activity Management foundation

A task definition and the real-world activity performed for it are separate records. The task remains the planned unit of work; `task_contexts` stores its planned schedule and context (when, where, why, how, recurrence and estimated duration); `task_activity_logs` records what actually happened over time. This allows planned-vs-actual comparison without overwriting the original plan.

Activity is recorded only through explicit user input or an authorized integration. The system does not silently track GPS, device usage, location or people. Location is optional and manually supplied. AI-generated task/context suggestions remain proposals until the user confirms them.

Apply `src/database/schema/task_context_and_activity.sql` after `task_items.sql`. Sequelize model registration does not create or alter database tables. The new domain policies are covered by `taskContextPolicy.test.js` and `taskActivityPolicy.test.js`.


## AI collection generation

Main AI generates the complete useful top-level Human Activity collection catalog in ONE request:

- `POST /task-collections/ai-structures/generate` — accepts optional `{ "instruction": "..." }`; the authenticated actor is taken from the session.
- With no instruction, Main AI identifies all useful human-activity areas. There is no fixed target count; the response is capped at 100 collections per request to protect API/model limits.
- An instruction may narrow the scope, but the AI still returns all useful collections within that scope.
- The model must return a `collections` array. Each item is normalized to only name, description and visibility. Unexpected categories, variations, task types, tasks, context, schedule and activity-log fields are discarded.
- Every generated collection is created with `source=AI`. No child records are created by this endpoint.
- Existing active collection names are loaded across pages and passed to Main AI. Existing names and duplicates within the same AI response are skipped case-insensitively.
- If the request is unclear, Main AI returns a clarification question and no records are written.
- Execution requires the user's global autonomy switch and `actions.generateStructure=true`. The optional `generateStructureRequiresConfirmation=true` setting blocks autonomous execution.
- Each collection is independently audited as `ATTEMPTED`, then `SUCCEEDED` or `FAILED`. A failed insert does not prevent the remaining collections from being attempted; the response reports created, skipped and failed items.
- The authenticated user's ownership is applied by the collection service; no separate Management RBAC permission is required.

After opening a specific collection, users will be able to generate its Categories, selected Variations/Task Types, Tasks, individual Task Context fields, Schedule fields and Activity Log entries independently. These selective, parent-scoped generation actions are a separate implementation phase; they must never be generated by the bulk collection endpoint.

Enable the collection-generation switch in `/settings/ai-autonomy`. For an already-installed Supabase schema, keep the existing `task_ai_structure_generation_migration.sql` applied; this endpoint continues to use the existing autonomy settings and audit tables.


## Classification relationships and task lifecycle extensions

The additive schema `src/database/schema/task_relationships_and_lifecycle.sql` adds four focused tables without changing or deleting existing records:

- `task_classification_links` connects a task to a profession, role, designation, skill, expertise, work category, responsibility, department, business, industry, requirement, goal, objective, project, client, process, workflow, location, resource or tool. The table stores the classification type and record ID; the application must validate that the referenced record exists and is visible to the signed-in user.
- `task_dependencies` records prerequisite/blocking or related-task edges. Self-dependencies are rejected.
- `task_assignments` supports multiple people and assignment roles per task.
- `task_status_history` stores each status transition as an append-only event.

Active relationship uniqueness uses partial indexes, so an archived relationship can be added again later. Sequelize associations are registered with `constraints: false`; no database foreign keys or automatic schema synchronization are introduced. This migration is additive and safe to apply after the task and classification base schemas.


### Task-to-Classification API

The task runtime mounts owner-scoped classification links under `/task-collections`:

- `GET /:collectionId/tasks/:taskId/classifications` — list active classification links for an owned task.
- `POST /:collectionId/tasks/:taskId/classifications` — link a visible active Classification Management record. Body: `{ "classificationType": "skills", "classificationId": 12, "relationshipType": "USES" }`.
- `DELETE /:collectionId/tasks/:taskId/classifications/:linkId` — soft-archive a link without deleting either the task or classification record.

Supported classification types are the canonical 20 keys registered by Classification Management: `professions`, `roles`, `designations`, `skills`, `expertise`, `categories`, `responsibilities`, `departments`, `businesses`, `industries`, `requirements`, `goals`, `objectives`, `projects`, `clients`, `processes`, `workflows`, `locations`, `resources`, `tools`. Supported relationship types are `RELATED_TO`, `REQUIRES`, `ENABLES`, `APPLIES_TO`, `SUPPORTS`, `DELIVERS`, `USES` and `PERFORMED_BY`.

The API checks active collection ownership, task ownership, classification type validity, and visibility of the referenced active classification record. System records and the signed-in user's personal records are linkable; other users' private records are not. Link deletion is an archive operation. Classification tables are reused directly; no duplicate classification tables are created.


### Task dependency API

- `GET /tasks/:taskId/dependencies` — list active dependencies for any owned task.
- `POST /tasks/:taskId/dependencies` — create a dependency with body `{ "dependsOnTaskId": 45, "dependencyType": "BLOCKS" }`.
- `DELETE /tasks/:taskId/dependencies/:dependencyId` — archive a dependency edge.
- Backward-compatible collection routes remain available at `/:collectionId/tasks/:taskId/dependencies`.

A dependency can connect any two active tasks owned by the same user, including independent tasks and tasks from different collections. The relationship's `collection_id` is populated only when both tasks belong to the same collection; otherwise it is NULL. Apply `src/database/schema/task_dependency_collection_independent_migration.sql` after `task_relationships_and_lifecycle.sql` to make this possible on an existing database. The migration only drops NOT NULL from this relationship metadata column and adds an independent-task lookup index; it does not modify or delete existing edges. The Task Management UI uses the collection-free endpoints. Its task selector currently offers tasks from the currently loaded page; searching across all pages is a follow-up improvement.

Both tasks must be active and owned by the signed-in user; they may be independent or belong to different collections. Self-dependencies are rejected. Blocking dependencies are checked against the owner's active blocking-edge graph to prevent cycles. Supported types are `BLOCKS`, `RELATES_TO` and `DUPLICATES`. The API never deletes task records.


### Task status history

Task creation writes the initial status event, and every actual status transition writes a new `task_status_history` row in the same database transaction as the task mutation. If the history write fails, the task status mutation is rolled back. Task detail responses include the ordered `statusHistory` timeline. The current status remains on `tasks`; history rows are append-only.


## AI task execution, prompt management and history

The task module exposes four distinct capabilities while keeping AI generation separate from execution:

- AI Generation remains on `POST /ai-tasks/generate`; it creates task proposals and does not execute them.
- Execution Prompt Management: `GET/POST /execution-prompts`, `PATCH/DELETE /execution-prompts/:promptId`. Prompts are owner-scoped, versioned, and soft-archived.
- AI Execution: `POST /tasks/:taskId/execute` with `{ "promptId": 1, "additionalInstructions": "..." }`. It loads the authenticated user's task and prompt, sends a task-specific request to Main AI, and stores the generated work product. This first implementation is AI-response execution only; it does not run shell commands, modify project files, call external APIs, or perform other external side effects.
- Execution History: `GET /execution-history`, `GET /execution-history/:executionId`, and `GET /tasks/:taskId/execution-history`. History stores task and prompt snapshots, prompt version, provider/model, usage, output, status, and error details.

Apply `src/database/schema/task_execution_management.sql` to Supabase PostgreSQL after `task_items.sql`. Model registration does not create or alter tables. Chat AI has no relationship or integration in this phase; execution uses the existing Main AI service only.


### Independent task classification links

Independent tasks can be linked to Classification Management records before a collection or category is assigned. The task-to-classification API also supports the collection-free routes:

- `GET /task-collections/tasks/:taskId/classifications`
- `POST /task-collections/tasks/:taskId/classifications`
- `DELETE /task-collections/tasks/:taskId/classifications/:linkId`

For an existing database, apply `src/database/schema/task_independent_relationships_migration.sql` after `task_relationships_and_lifecycle.sql` and `task_independent_records_migration.sql`. This migration only makes the nullable collection reference optional for classification links; it does not delete or rewrite existing links. The independent-task relationship API will return a schema error until the migration is applied.


### Task context CRUD

Task Context now has owner-scoped read, upsert and remove APIs for both independent and collection-based tasks:

- `GET /task-collections/tasks/:taskId/context`
- `PUT /task-collections/tasks/:taskId/context`
- `DELETE /task-collections/tasks/:taskId/context`
- Collection-based equivalents: `/:collectionId/tasks/:taskId/context`

Context remains optional and separate from the task record. Saving context never creates, updates or deletes the task itself. The API validates dates, recurrence, location type and estimated duration, and verifies task ownership on every request.

For existing databases, apply `src/database/schema/task_independent_context_migration.sql` after `task_context_and_activity.sql` to allow context records for independent tasks. This is additive and does not rewrite existing context rows.


### Task progress timeline and actual work duration

The task runtime now persists status transitions through the existing `task_status_history` model and exposes a combined, owner-scoped progress timeline:

- `GET /task-collections/tasks/:taskId/timeline`
- `GET /task-collections/:collectionId/tasks/:taskId/timeline`

The response combines status transitions and activity events in newest-first order. Actual work duration is calculated from activity intervals: `STARTED` / `RESUMED` begin or resume a work interval, while `PAUSED` / `COMPLETED` stop it. An open interval is counted up to the current time and reported as running. The calculation does not use planned schedule or estimated duration.

Task Management automatically records timer events when status changes to `IN_PROGRESS` (start/resume), `BLOCKED` (pause), or `DONE` (complete). Users can still record activity notes and location changes manually. Status transitions and timer/activity events are distinct records: status history is written transactionally with the task status change; timer events are append-only activity records.

For an existing Supabase database, apply `src/database/schema/task_timeline_and_duration_migration.sql` after `task_relationships_and_lifecycle.sql` and `task_activity_logs_independent_migration.sql`. This creates the status-history table if missing, makes its collection reference nullable, and adds lookup indexes. It preserves existing task data. Runtime task status writes now require this migration to be applied.

## Parent–child task progress

The existing `tasks.parent_task_id` field represents hierarchy; no duplicate hierarchy table is introduced. Owner-scoped hierarchy endpoints are available at:

- `GET /tasks/:taskId/hierarchy` — independent task hierarchy.
- `GET /:collectionId/tasks/:taskId/hierarchy` — collection task hierarchy.

The response includes the parent, active direct children, and a progress roll-up. Progress is `DONE active children / all non-cancelled active children × 100`; cancelled children are excluded. A parent with no active children returns `percentage: null`. The roll-up is display-only and never changes the parent status. Parent deletion remains blocked while children exist. Task dependencies (BLOCKS / RELATES_TO / DUPLICATES) remain a separate relationship from parent–child hierarchy.

The Task Management UI exposes a **Subtasks / Progress** panel for each collection task. No database migration is required for this feature because it reads the existing `parent_task_id` field.

## Task dependencies

Task dependencies are separate from the `parent_task_id` hierarchy and use the existing `task_dependencies` table. The collection-free endpoints `GET/POST /tasks/:taskId/dependencies` and `DELETE /tasks/:taskId/dependencies/:dependencyId` are the preferred API. Backward-compatible collection-scoped endpoints remain available.

Supported types are `BLOCKS`, `RELATES_TO`, and `DUPLICATES`. For a `BLOCKS` record, the task identified by `dependsOnTaskId` is the prerequisite that must be completed before the current task is ready. Self-dependencies and circular blocking chains are rejected. Both endpoints must be active tasks owned by the authenticated user, but may belong to different collections or be independent. Removing a relationship archives it rather than deleting its history.

The Task Management UI provides a Dependencies panel to add, inspect and remove these links. It displays an outstanding prerequisite when the prerequisite task is present in the currently loaded task page and is not `DONE`. This is informational only: task status transitions are not automatically blocked or changed. Apply `src/database/schema/task_dependency_collection_independent_migration.sql` after `task_relationships_and_lifecycle.sql` to make the existing dependency table's collection metadata nullable.


### Global Task Management filters and pagination

The global `/task-collections/tasks` listing supports `collectionScope=ALL|INDEPENDENT|LINKED` to show all tasks, tasks without a collection, or tasks linked to a collection. It also supports `dependencyFilter=ALL|HAS|NONE` to filter tasks with or without active dependency edges. Existing `parentTaskId=ROOT|CHILDREN` filters parent tasks and subtasks. The global page uses server pagination (20 records per page) and retains AI task generation and independent Task CRUD. These filters reuse the existing `tasks` and `task_dependencies` tables; no migration is required.


### Unified Task Details workspace

The global Task Management page opens a unified details workspace for each task. It includes overview, classification links, optional context, activity log, status timeline, direct-child hierarchy/progress, and collection-independent dependency management. Context, activity, timeline, and hierarchy use owner-scoped independent-task endpoints when `collection_id` is null and collection-scoped endpoints otherwise. Dependencies use the collection-free `/tasks/:taskId/dependencies` routes and can connect any two active tasks owned by the same user. The task selector currently offers tasks from the loaded page; cross-page task search is a follow-up improvement.


### Dependency detail direction

The collection-independent dependency detail endpoint returns both directions for the selected task. Each row includes `direction` (`OUTGOING` or `INCOMING`) and an owner-scoped, active `related_task` summary containing title, status, priority, and collection ID. Outgoing means the selected task depends on the related task; incoming means another task depends on the selected task. Archived or non-owned related tasks are omitted. The UI separates prerequisite tasks from dependent tasks and removes incoming edges using their source task ID.


### Project / Collection dependency graph

The owner-scoped graph endpoint is `GET /dependency-graph?scope=ALL|INDEPENDENT|COLLECTION&collectionId=<id>`. `COLLECTION` requires an active collection owned by the authenticated user. The response includes active task nodes, active dependency edges within the selected scope; for a collection view, connected tasks from other collections are also included as related nodes, and a prerequisite-first `executionOrder` calculated from `BLOCKS` edges only. It also returns `nextEligibleTask`, the first unfinished TODO/IN_PROGRESS task whose blocking prerequisites are all DONE; it is null when no such task exists or a blocking cycle is detected. `RELATES_TO` and `DUPLICATES` are displayed relationships and do not affect execution order. If a blocking cycle exists in existing data, `hasBlockingCycle` is true, `cycleTaskIds` identifies nodes that could not be topologically ordered, and consumers must not treat the partial order as a complete execution plan. The graph is capped at 2,000 tasks per request; `truncated` indicates that the cap was reached. This feature reuses `tasks` and `task_dependencies`; no new table or migration is required.


### Prerequisite-aware AI execution

The AI Execution workspace calls `GET /tasks/:taskId/execution-readiness` before enabling execution. The endpoint checks active `BLOCKS` prerequisites and returns their task status. A prerequisite must be `DONE`; missing, archived, or inaccessible prerequisite tasks are treated as unavailable blockers. Tasks already in `DONE`, `CANCELLED`, or `BLOCKED` status are not eligible for AI execution. The execute endpoint repeats the readiness check server-side and responds with `409 TASK_EXECUTION_BLOCKED` when the task is not eligible, so bypassing the UI cannot skip prerequisites. The workspace also displays the prerequisite-first execution sequence from the dependency graph. This uses existing task and dependency records; no migration is required.


## Controlled execution queue

The authenticated task execution queue action is:

- `POST /task-collections/tasks/:taskId/queue-action`
- Body: `{ "action": "START" | "PAUSE" | "RESUME" | "COMPLETE", "note"?: string }`

Queue lifecycle rules:

- `START` moves an eligible `TODO` task to `IN_PROGRESS`, after checking blocking prerequisites, and records `STARTED`.
- `PAUSE` records `PAUSED` in the existing `task_activity_logs`; the task's main status remains `IN_PROGRESS`.
- `RESUME` requires the latest activity to be `PAUSED`, rechecks prerequisites, and records `RESUMED`.
- `COMPLETE` requires an actively running task, changes its status to `DONE` (using the existing task status history mechanism), and records `COMPLETED`. Completion is an explicit user action; AI output never completes a task automatically.
- Invalid transitions and blocked prerequisites return HTTP 409.

No new database table or migration is introduced. The AI Execution workspace exposes Start, Pause, Resume and user-confirmed Complete controls.

### Failed AI execution retry

The execute endpoint also checks for an existing `RUNNING` history record for the same owner and task and returns `409 TASK_EXECUTION_ALREADY_RUNNING` rather than starting an obvious duplicate. This is a preflight guard; it is not a cross-request atomic lock, so strict concurrent-request exclusion would require a database-level partial unique index and a separately approved migration.\n\nFailed execution records can be retried with `POST /task-collections/execution-history/:executionId/retry`. The endpoint is owner-scoped and only accepts an execution whose status is `FAILED`; running, successful, or otherwise non-failed records return `409 TASK_EXECUTION_NOT_RETRYABLE`. A retry creates a new execution-history record and reuses the original task, prompt ID and saved additional instructions. The task and prompt are revalidated and prerequisite readiness is checked again. The original failed record remains unchanged. The Execution History UI exposes Retry only for failed records. This reuses the existing `task_execution_history` table; no migration is required.


## Aether ability pipeline integration

When Main AI is configured, the task execution runtime composes the existing abilities into the live task execution endpoint:

1. Task Understanding
2. Task Analysis
3. Task Decomposition
4. Execution Planning and approval gate
5. Assigned-resource resolution (including explicitly shared Admin resources)
6. Existing task execution service and assigned resource adapters
7. Evidence extraction, acceptance-criteria verification, result delivery and execution learning

The runtime reuses existing task/resource/approval/execution records and adapters. Missing assigned resources are submitted through the existing Admin Resource Collection Request workflow; execution remains blocked until the task has the required assigned resources. Admin-owned resources are visible cross-owner only when a Master Admin explicitly publishes an active resource using the existing `aetherSharing` configuration. Ordinary user resources are not cross-shared.

The existing task execution router and queue now delegate execution through this pipeline while retaining prompt, history and retry service methods. If Main AI is unavailable, the runtime retains the existing task execution behavior rather than failing the whole task-collections module.

Verification uses Main AI against sanitized persisted execution evidence. A failed/unavailable verifier does not rewrite the underlying execution record as verified; the result is marked `NEEDS_REVIEW`. Learning remains an analysis signal and is not persisted as permanent Knowledge Store data.

Focused regression suite: `npm run test:aether-integration`.


## Central Ability Router (initial integration)

- `application/createAetherAbilityRouter.js` maintains a bounded catalog for the known Ability 01–20 roadmap and deterministically routes task intent to candidate optional abilities (11–20).
- The live task execution pipeline invokes the router after task analysis and includes its result in `aetherPipeline.abilityRouting`.
- The router reports `NOT_CONNECTED` when a selected ability is not wired into this task runtime, and `NEEDS_INPUT` when required structured inputs (for example research sources, decision options, or a progress plan) are absent.
- The currently connected core task pipeline is identified separately from optional ability selection. The router selects optional abilities; the optional executor invokes connected abilities only when required inputs are present. Routing and ability execution cannot bypass task resource resolution, approvals or execution guards.
- Intent matching is deterministic and conservative; it is a first routing layer, not a learned classifier. Ambiguous requests may require later improvements.
- Tests: `npm run test:aether-ability-router` and `npm run test:aether-integration`.


### Optional ability execution

The task runtime receives the existing Ability 11–20 service instances from the application composition root. After task analysis, the central router selects matching abilities; the optional ability executor invokes only selected abilities that are connected and have their required structured inputs. It supports per-ability input payloads keyed by ability ID (for example `abilityInputs[14].sources`).

The current dispatcher uses the existing contracts: knowledge structure, idea generation, problem solving, research, decision evaluation, goal planning, progress assessment, communication composition, tool planning and evolution assessment. Their bounded results are passed into decomposition/planning and the existing task execution prompt. Missing inputs are reported as `NEEDS_INPUT`; unavailable services are `NOT_CONNECTED`; failures are surfaced as `FAILED` without being described as completed.

This integration does not publish knowledge, persist drafts or progress, execute external tools, send communications, change user tasks, approve actions or deploy changes. Ability 19 remains planning-only. Resource resolution, task assignment checks, human approval and the existing execution guards remain authoritative.

Focused tests: `npm run test:aether-integration`.

Structured `abilityInputs` are accepted only by the authenticated task execution endpoint and consumed by the selected ability services. Raw structured inputs are deliberately removed before delegating to the base task executor, so source text and other raw ability payloads are not copied into the task execution history input snapshot. Only bounded ability results/context needed for the task execution prompt are forwarded.
