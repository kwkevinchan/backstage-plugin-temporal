# @kwkevinchan/backstage-plugin-temporal-backend-module-llm

## 0.6.1

### Patch Changes

- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1
  - @kwkevinchan/backstage-plugin-temporal-node@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [3764b4a]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [564092d]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.3.0

## 0.2.1

### Patch Changes

- @kwkevinchan/backstage-plugin-temporal-common@0.2.1
- @kwkevinchan/backstage-plugin-temporal-node@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.2.0

## 0.1.0

### Minor Changes

- First release of the optional LLM backend module for `@kwkevinchan/backstage-plugin-temporal-backend`.
  - Registers a graph enricher on `temporalGraphExtensionPoint` that reads OpenAI Agents SDK and Vercel AI SDK model calls and tool calls from workflow histories, attaches summaries under `node.extensions.llm`, and aggregates token usage and model call counts under `group.extensions.llm`.
  - Mounts `GET /api/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId` to return the full model-call record (messages, reasoning, tool calls, usage, and raw payload).
