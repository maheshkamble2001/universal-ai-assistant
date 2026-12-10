Developer and migration scripts. Scripts must be explicitly invoked and must not perform destructive actions by default.

## Main AI live runtime verification

From `backend-new`, configure the provider API keys you want to test in `.env`, then run one mode at a time:

- `npm run verify:main-ai-runtime -- main` — verifies the pinned Anthropic Main AI route.
- `npm run verify:main-ai-runtime -- auto` — tries configured runtime providers in task-priority order and records fallback failures.
- `npm run verify:main-ai-runtime -- all` — runs configured providers in parallel and uses Anthropic for synthesis when its credential is configured.

The script uses environment credentials only; it does not read encrypted credentials from the managed-provider database. It prints provider/model metadata, sanitized failure summaries, token usage when returned by the provider, and latency. Each invocation makes real provider API requests and may incur provider charges. Do not paste API keys into logs or chat.
