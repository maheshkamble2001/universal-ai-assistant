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

- task_collections: collection identity, owner, description, visibility, lifecycle and source.
- task_categories: system/custom category hierarchy.
- task_types: category-bound task type definitions.
- tasks: title, description, collection/category/type references, status, priority, source and scheduling fields.
- task_tags and task_tag_assignments: flexible labels.
- task_comments and task_activity_logs: collaboration and audit trail.
- task_ai_suggestions: AI proposals with confidence, evidence and review state.

AI output is a proposal by default. Persisting or applying an AI suggestion must pass the same authorization and validation rules as a manual action.
