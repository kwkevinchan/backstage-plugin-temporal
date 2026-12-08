# @kwkevinchan/backstage-plugin-temporal-backend-module-llm

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal-backend-module-llm.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal-backend-module-llm)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@kwkevinchan/backstage-plugin-temporal-backend-module-llm)](https://socket.dev/npm/package/@kwkevinchan/backstage-plugin-temporal-backend-module-llm)

Optional backend module for `@kwkevinchan/backstage-plugin-temporal-backend` that recognizes LLM model and tool calls in Temporal workflow histories:

- Supports OpenAI Agents SDK and Vercel AI SDK Temporal integrations.
- Enriches workflow graph nodes and event groups with summaries and token totals.
- Serves the full model-call record route: `GET /api/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId`.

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
