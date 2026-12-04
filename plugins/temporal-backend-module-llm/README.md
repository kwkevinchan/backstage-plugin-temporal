# @kwkevinchan/backstage-plugin-temporal-backend-module-llm

This optional backend module for `@kwkevinchan/backstage-plugin-temporal-backend` recognizes LLM model and tool calls in Temporal workflow histories. It supports OpenAI Agents SDK and Vercel AI SDK Temporal integrations. It enriches workflow graph nodes and event groups with summaries and token totals. It also serves the full model-call record route (`/api/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId`).

Pair it with `@kwkevinchan/backstage-plugin-temporal-module-llm` on the frontend.

## Installation

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-llm
```

Register the module in `packages/backend/src/index.ts` next to `@kwkevinchan/backstage-plugin-temporal-backend`:

```ts
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-llm'),
);
```

## Authorization

The `/llm-calls/:eventId` route checks the same read permissions as the workflow graph route via `temporalAccessServiceRef.loadWorkflow`. It requires `temporal.workflow.read` on the matching catalog entity, or `temporal.workflow.list` when opened without an entity. The backend does not fetch payloads stored in External Storage.
