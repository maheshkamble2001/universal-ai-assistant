# AI provider integration and Main AI utilities

Google Gemini is one provider adapter in the project, not the project's only supported provider. The current first Main AI transport adapter uses Gemini while the Admin AI Utility and Chat AI Utility call a provider-independent task-executor contract. Dynamic multi-provider registration, capability-based model selection, provider routing, and evaluator workflows are the next orchestration phase and are not yet complete. Configure the current Gemini adapter with a server-side key:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-3.8-flash
```

The Main AI uses Gemini 3.8 Flash for lightweight decision-making, planning and task routing. Its model is configurable through `GEMINI_MODEL`; if unset, the application defaults to `gemini-3.8-flash`. The account's current AI Studio quota applies (the supplied project dashboard showed 5 RPM and 20 RPD for Gemini 3.8 Flash), so monitor usage and use a lower-quota-pressure Gemini model only when intentionally configured.

Database INSERT, UPDATE and DELETE operations must be exposed to Main AI only through authenticated, permission-checked backend tools. The model must never receive database credentials or execute raw SQL directly. Sequelize remains the execution layer; use transactions, input validation, scoped permissions and audit logging for mutations. Large jobs should be delegated to backend workers, not another AI provider.

The key is never returned by status endpoints. Do not put it in frontend environment variables or commit it to source control.

## Authenticated API

The routes are mounted under the backend API prefix:

- `GET /ai/google-models` — list the requested model entries and their setup status
- `GET /ai/google-models/:modelKey/status` — one model's safe configuration status
- `POST /ai/google-models/:modelKey/test` — perform a live provider check for a supported capability
- `POST /ai/google-models/:modelKey/generate` — text/multimodal generation and robotics requests
- `POST /ai/google-models/:modelKey/speech` — text-to-speech requests
- `POST /ai/google-models/:modelKey/embeddings` — embedding requests
- `POST /ai/google-models/:modelKey/live/handshake` — validate and close a Live API session
- `POST /ai/google-models/:modelKey/music/handshake` — validate and close a Lyria Realtime session

All routes require the existing authentication middleware. Request/response transport encryption remains controlled by the existing central encryption configuration.

## Capability boundaries

Generation, robotics, TTS, embeddings and Live sessions use separate SDK surfaces. The Live API route currently exposes a session handshake through the application adapter; a browser/mobile client still needs to stream audio/video frames and handle server messages.

Catalogue states are deliberately distinct:
- `ID_VERIFIED_ENDPOINT_TEST_REQUIRED`: a documented candidate API model ID is present; live account access is not yet confirmed.
- `VERIFY_API_ID`: exact API model ID is not confirmed; calls are blocked.
- `NOT_AVAILABLE_IN_GEMINI_DEVELOPER_API`: the requested product is not currently exposed as this Gemini Developer API capability.

Lyria Realtime has a dedicated music-session adapter (`live.music.connect`) and Gemini Live models use the Live session adapter (`live.connect`). These are session-handshake endpoints only; they do not proxy persistent media streaming. A display entry is not proof of account access, so each provider still needs a real credential-backed test.

## Local tests

```bash
npm run test:main-ai
npm run test:google-ai
```


## Separate AI utility systems

The backend exposes two separately scoped utility systems:

- `/admin/ai-utilities` — Master Admin only. Project analysis, development planning, code review, architecture/security review, provider/model planning, and technical research.
- `/ai/utilities` — authenticated Chat AI utility surface attached to the Main AI API. Intent understanding, task planning, research assistance, answer review, and knowledge assistance.

Both systems share the Main AI task-executor adapter today, but have separate catalogs, prompts, API scopes, and authorization boundaries. The Admin utility requires the Master Admin claim; Chat utilities require a valid authenticated session. Admin execution emits structured operational log events without logging prompts or secrets.

The utility application layer depends on a provider-neutral `taskExecutor.execute(...)` contract. When the dynamic provider/model router is implemented, it can replace the current Main AI adapter without changing either utility catalog or its authorization rules.

## Utility tests

```bash
npm run test:ai-utilities
npm run test:main-ai
```


## Main AI pre-routing Prompt Optimizer

Every production Main AI task passes through the Prompt Optimizer before the task provider/model configuration is resolved. The optimizer first normalizes/compacts the task locally. Tasks shorter than 1,200 characters use the local compaction pass only; longer tasks use a dedicated low-thinking Gemini optimizer executor with a 256-token maximum output budget. This threshold avoids spending an AI call on small prompts where optimization overhead could exceed savings. Configure its model independently with `GEMINI_PROMPT_OPTIMIZER_MODEL` (defaults to `gemini-3.8-flash`). The optimized task is then passed to Main AI's task execution path. The optimizer executor calls the provider adapter directly and never calls Main AI, preventing recursion.

The optimizer's provider usage is returned under `data.promptOptimization.usage` alongside the normal task model usage. If AI optimization fails or cannot shorten the structured prompt, the deterministic local prompt is retained. The current task provider resolver is still Gemini-backed; this ordering creates the pre-routing boundary for a future multi-provider/model selector but does not itself implement dynamic model selection.

## AI-powered Prompt Optimizer

The authenticated Chat AI utility API exposes `POST /ai/utilities/optimize-prompt`. It first compacts and normalizes the supplied task locally (deduplicates repeated constraints, removes blank sections), then asks the shared Main AI task executor to rewrite it as the shortest unambiguous prompt while preserving every requirement. The current Main AI transport uses the configured Gemini model; provider selection remains behind the task-executor boundary so a future model router can replace it without changing this utility.

The optimizer requests a low thinking level and a small provider-side output budget (derived from the compact prompt, capped at 800 tokens). The downstream task's `maxOutputTokens` is also retained in the returned prompt metadata/instructions. If Main AI is unavailable or fails, the service returns the deterministic local compact prompt and records a safe fallback reason. Set `useAI: false` to request local-only optimization.

Request fields: `task` (required), `context`, `constraints` (string array), `acceptanceCriteria` (string array), `outputFormat`, `language`, `maxOutputTokens` (64–4000; downstream response target), and `useAI` (default true). The AI optimization call itself is metered by the configured provider. Returned token counts are provider-reported usage when available; local character/4 estimates are approximate only.
