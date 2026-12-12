Developer and migration scripts. Scripts must be explicitly invoked and must not perform destructive actions by default.

## Main AI live runtime verification

From `backend-new`, configure the provider API keys you want to test in `.env`, then run one mode at a time:

- `npm run verify:main-ai-runtime -- main` — verifies the pinned Anthropic Main AI route.
- `npm run verify:main-ai-runtime -- auto` — tries configured runtime providers in task-priority order and records fallback failures.
- `npm run verify:main-ai-runtime -- all` — runs configured providers in parallel and uses Anthropic for synthesis when its credential is configured.

The script uses environment credentials only; it does not read encrypted credentials from the managed-provider database. It prints provider/model metadata, sanitized failure summaries, token usage when returned by the provider, and latency. Each invocation makes real provider API requests and may incur provider charges. Do not paste API keys into logs or chat.


## Consolidate legacy PostgreSQL data into Supabase

Supabase is the only PostgreSQL database used by the application runtime. Neon and Prisma URLs are retained only as migration sources until their data is verified in Supabase.

Configure these values in `.env` (or the active environment file):

- `SUPABASE_DATABASE_URL` — destination database.
- `NEON_DATABASE_URL` — legacy source, if it contains application data.
- `PRISMA_DATABASE_URL` — legacy source, if it contains application data.

From `backend-new`, first create a migration inventory without writing data:

```bash
npm run migrate:legacy-databases-to-supabase
```

Only after reviewing the report and taking a provider-side snapshot of the destination, apply the migration:

```bash
npm run migrate:legacy-databases-to-supabase -- --apply
```

The script does not drop or truncate source or destination tables. It creates a destination table only when it is missing, and only copies rows when the source and destination primary-key definitions match. Existing primary-key rows are not overwritten. Tables without a primary key, tables with mismatched keys, and conflicting records are reported for manual reconciliation. The migration copies table rows and basic table structure; it does not migrate database roles, grants, RLS policies, triggers, views, extensions, or all secondary indexes. Keep the legacy source URLs until the migration report and application data are independently verified.
