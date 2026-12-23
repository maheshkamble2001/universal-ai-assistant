# Aether Token Budget and Usage Policy

## Purpose

Aether allocates output tokens according to the task instead of applying one global output cap. Model capabilities remain authoritative: an application budget can never exceed the selected model's declared output limit or context window.

## Default output budgets

| Task class | Default output budget |
| --- | ---: |
| General conversation | 8,000 tokens |
| Reasoning and planning | 16,000 tokens |
| Research and reports | 24,000 tokens |
| Coding | 24,000 tokens |
| Large or multi-file projects | 32,000 tokens |

The task classifier recognizes English and selected Marathi task phrases. An explicit integer budget can override the task default when it is at least 64 tokens and does not exceed the selected model's maximum.

## Provider and context limits

The Claude Haiku 5.5 catalogue declares a 1,000,000-token context window and 128,000-token maximum output. Other models must declare their own limits; Aether must not assume that Claude's limits apply to them.

For Anthropic requests, Aether calls the token-count endpoint before generation when supported. If counting is unavailable, the request proceeds using a text estimate and the provider remains authoritative. A request is rejected before generation when the counted input plus allocated output exceeds the model context window.

## Continuation policy

- Anthropic output is generated in chunks of at most 16,000 tokens.
- Continuation occurs only when the provider returns `stop_reason: max_tokens`.
- The total output across the initial response and continuations cannot exceed the task's allocated budget.
- Up to seven continuation requests are allowed, sufficient for the declared 128,000-token maximum when using 16,000-token chunks.
- Continuation uses the same provider/model and preserves the preceding assistant content blocks.
- A continuation failure preserves the partial response and exposes a safe error code in completion metadata.
- Normal `end_turn` responses are never continued.

## Usage telemetry and estimated cost

Provider usage telemetry aggregates daily request counts, success/failure counts, rate limits, latency, input tokens, output tokens and estimated USD cost. Redis retention defaults to 90 days.

The Master Admin usage endpoint is:

`GET /api/admin/provider-management/usage?days=30`

The `days` parameter accepts integers from 1 through 90. The endpoint is protected by authentication and Master Admin authorization.

A model without configured pricing is reported as `estimatedCostUsd: null`; Aether never invents a cost. The current Claude Haiku 5.5 base pricing metadata is:
- Up to 100,000 prompt tokens: USD $0.10 / million input tokens and $0.50 / million output tokens.
- Over 100,000 prompt tokens: USD $0.50 / million input tokens and $2.50 / million output tokens.

Pricing source: https://platform.claude.com/docs/en/about-claude/pricing

Cost is an estimate. Prompt-length pricing is applied separately to each measured provider request, including continuation requests. Current calculation excludes cache read/write pricing, prompt caching discounts, batch discounts, tool charges, taxes, and provider-specific adjustments. Do not treat the estimate as an invoice or exact provider bill.

## Verification

Run from `backend-new`:

```bash
npm run test:token-budget
```

The test suite covers task budgets, provider limits, context preflight, response continuation, usage aggregation, cost estimation and the Admin summary endpoint.


## Multi-provider orchestration

The `all` orchestration mode treats the existing task output-token allocation as one shared ceiling for the complete operation:
- The budget is divided across the selected provider responses.
- If the budget cannot provide at least 64 output tokens to every eligible provider, fan-out is reduced in provider-priority order.
- When at least 64 tokens remain after minimum provider allocations, a portion is reserved for the Main AI synthesis call.
- Provider generations plus synthesis never receive allocations whose sum exceeds the task's `allocatedTokens` value.
- Routing metadata reports each provider allocation, synthesis allocation, providers skipped by the budget and the total allocated output tokens.

This is an output-token ceiling, not a monetary spending cap. Each selected provider still receives the prompt and incurs its own input-token usage. A strict USD ceiling would require a separate cost-budget policy and configured pricing for every provider/model.
