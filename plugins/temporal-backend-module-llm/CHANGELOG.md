# @kwkevinchan/backstage-plugin-temporal-backend-module-llm

## 0.1.0

### Minor Changes

- First release of the optional LLM backend module for `@kwkevinchan/backstage-plugin-temporal-backend`.
  - Registers a graph enricher on `temporalGraphExtensionPoint` that reads OpenAI Agents SDK and Vercel AI SDK model calls and tool calls from workflow histories, attaches summaries under `node.extensions.llm`, and aggregates token usage and model call counts under `group.extensions.llm`.
  - Mounts `GET /api/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId` to return the full model-call record (messages, reasoning, tool calls, usage, and raw payload).
