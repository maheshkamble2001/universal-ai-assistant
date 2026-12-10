# Classification Management

Classification Management is the master-data layer used to classify Human Activity Management records. The flow is direct:

1. Main AI generates reusable Classification Type definitions.
2. Generated definitions are saved as DRAFT records in the Classification Type Registry.
3. Master Admin activates the required types.
4. Users manage records directly under each active type.

There is no separate candidate-review or duplicate-review stage in the user workflow.

## Classification Type Registry

- Table: `classification_type_registry`
- Model: `models.typeRegistry`
- Registry definitions are open-ended; the existing 20 dedicated classification tables remain supported.
- Fields include type key, display name, description, dimension key/name, purpose, optional parent type key, value model, hierarchy/relationship flags, source and status.
- AI-generated types are saved with `source = AI` and `status = DRAFT`.
- Only Master Admin can generate, create, update or activate shared registry definitions. Authenticated users can read the registry.
- AI output is validated as JSON before any registry insert. Existing type keys are skipped and never overwritten.

### Registry API

All endpoints are mounted under the configured API prefix.

- `GET /classifications/types?status=ALL&page=1&limit=100&search=` — list registry definitions.
- `POST /classifications/types/generate` — Main AI generates type definitions and saves them as drafts. Body: `{ "count": 20, "instruction": "optional direction", "dimensions": [], "responseLanguage": "auto" }`.
- `POST /classifications/types` — create a definition manually (Master Admin).
- `PATCH /classifications/types/:id` — update a definition or change its status to `ACTIVE` / `ARCHIVED` (Master Admin).
- `DELETE /classifications/types/:id` — safely archive a definition; the row and existing values are preserved (Master Admin).

## Classification values

The current 20 definitions continue to use their existing dedicated tables and APIs:

`professions`, `roles`, `designations`, `skills`, `expertise`, `categories`, `responsibilities`, `departments`, `businesses`, `industries`, `requirements`, `goals`, `objectives`, `projects`, `clients`, `processes`, `workflows`, `locations`, `resources`, `tools`.

New AI-generated registry types use the generic `classification_type_values` table and model `models.typeValues`, so new types do not require adding a new SQL table or Sequelize model each time.

- `GET /classifications/types/:typeKey/records` — list records.
- `POST /classifications/types/:typeKey/records` — create a personal record.
- `PATCH /classifications/types/:typeKey/records/:id` — update an owned personal record.
- `DELETE /classifications/types/:typeKey/records/:id` — soft archive an owned personal record.

The 20 existing dedicated endpoints remain unchanged. Record ownership, authentication, validation and parent scope checks remain enforced. System records are read-only to regular users.

## Database setup

Classification data belongs to Supabase PostgreSQL. Apply these scripts in Supabase SQL Editor:

1. `src/database/schema/classification_management.sql` (if not already installed).
2. `src/database/schema/classification_type_registry.sql` (run the latest version; it creates the registry, generic values table, and seeds the existing 20 types).

The registry script uses `IF NOT EXISTS` and idempotent seed checks. Re-running it will not overwrite existing type definitions. Sequelize model registration never calls `sync()` or `alter()`.

## Source and lifecycle

- Registry source: `SYSTEM`, `MANUAL`, `AI`, `IMPORT`.
- Registry status: `DRAFT`, `ACTIVE`, `ARCHIVED`.
- Value record source: `MANUAL`, `AI`, `IMPORT`, `INTEGRATION`.
- Value status: `ACTIVE`, `ARCHIVED`.
- IDs linking to users/workspaces remain scalar cross-database references; no SQL foreign keys are introduced.

## Tests

```bash
npm run test:classification
```
