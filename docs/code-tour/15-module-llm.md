# Code tour 15: LLM modules

English | [繁體中文](../zh-TW/code-tour/15-module-llm.md)

- **Covered paths**:
  - `plugins/temporal-backend-module-llm/src/module.ts`
  - `plugins/temporal-backend-module-llm/src/router.ts`
  - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts`
  - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts`
  - `plugins/temporal-backend-module-llm/src/service/llm/`
  - `plugins/temporal-module-llm/src/index.ts`
  - `plugins/temporal-module-llm/src/alpha.tsx`
  - `plugins/temporal-module-llm/src/api.ts`
  - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx`
  - `plugins/temporal-module-llm/src/components/LlmPanel.tsx`
- **Reference commit**: `5284fd2`
- **Reading depth**: `line-by-line`

## Question

How do the LLM backend and frontend modules recognize model calls, serve full call details, and extend the step graph, drawer, and timeline?

## Summary

The LLM modules connect to the core plugin exclusively through `temporal-node/alpha` and `temporal-react` extension contracts.

- **Graph enricher**: `temporalModuleLlm` registers `createLlmGraphEnricher` on `temporalGraphExtensionPoint` to annotate model calls, tool calls, and event groups with `extensions.llm`.
- **Detail route**: The backend mounts `GET .../runs/:runId/llm-calls/:eventId`, authorizes via `temporalAccessServiceRef`, and reads parsed steps via `temporalHistoryStepsServiceRef`.
- **Frontend step extension**: `temporalLlmStepExtension` (legacy) and `temporalLlmStepExtensionBlueprint` (`./alpha`) render model cards, dashed tool-call edges, and timeline token columns.
- **Graceful fallback**: `LlmPanel` fetches full records through `LlmCallClient` and displays `LLM_MODULE_MISSING_MESSAGE` if only the frontend module is installed.

## Narrative

An engineer opens an AI agent workflow run in Backstage. When `/graph` executes in `temporal-backend`, the registered LLM enricher inspects parsed steps with `vercelAiSdkAdapter` and `openaiAgentsAdapter`. It attaches model names, token usage, and inferred tool-call links under `extensions.llm`. On the frontend, `temporalLlmStepExtension` renders model-call cards and dashed tool edges. When the engineer clicks a model call, `LlmPanel` calls `GET .../llm-calls/:eventId` through `LlmCallClient` to display prompts, responses, and tool arguments.

## Diagram

![LLM backend graph enricher, model-call detail route, and frontend step extension](../images/code-tour-15-module-llm.excalidraw.svg)

## Step-by-step

1. **Register the graph enricher on `temporalGraphExtensionPoint`.**
   - **What**: `temporalModuleLlm` calls `temporalGraphExtensionPoint.addGraphEnricher(createLlmGraphEnricher())` during backend startup.
   - **Why**: Lets the core `/graph` endpoint include LLM metadata without `temporal-backend` knowing about AI SDKs.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/module.ts#temporalModuleLlm`
     - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts#createLlmGraphEnricher`
2. **Recognize model and tool calls through adapters.**
   - **What**: `readLlmSteps` runs `vercelAiSdkAdapter` and `openaiAgentsAdapter` (`readModelCall`, `readToolCall`) over parsed history steps, bounding inferred tool requests (`MAX_INFERRED_TOOL_REQUESTS_PER_CALL = 500`, `MAX_INFERRED_TOOL_REQUESTS = 2000`).
   - **Why**: Supports multiple agent frameworks cleanly while keeping matching work bounded on long runs.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/service/llm/llm.ts#readLlmSteps`
     - `plugins/temporal-backend-module-llm/src/service/llm/vercelAiSdk.ts#vercelAiSdkAdapter`
     - `plugins/temporal-backend-module-llm/src/service/llm/openaiAgents.ts#openaiAgentsAdapter`
3. **Attach `extensions.llm` summaries to graph nodes and groups.**
   - **What**: `summarizeModelCall` writes model name, duration, token usage, and tool-call metadata into `extensions.llm` on step nodes. `createLlmGraphEnricher`'s `enrichEventGroups` aggregates token usage and call counts onto event groups.
   - **Why**: Keeps the graph response compact while giving the frontend enough metadata for cards and timeline columns.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/service/llm/llm.ts#summarizeModelCall`
     - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts#createLlmGraphEnricher`
4. **Validate and authorize the detail route.**
   - **What**: `createRouter` mounts `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId`, validates `eventId`, and authorizes read access through `temporalAccessServiceRef.loadWorkflow`.
   - **Why**: Enforces identical entity ownership and read permissions as every core single-run endpoint.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/router.ts#createRouter`
5. **Read parsed steps through `temporalHistoryStepsServiceRef`.**
   - **What**: `LlmWorkflowQueries.llmCall` calls `temporalHistoryStepsServiceRef` to read history under the core plugin's event cap and decoder, then extracts the requested model call.
   - **Why**: Avoids duplicating history pagination or importing `temporal-backend` internals.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts#LlmWorkflowQueries`
6. **Return full call details with truncation and error safety.**
   - **What**: The route returns `record` (plus `raw` when present), or `unavailable` and `external` when the payload is pending, codec-encoded, or in External Storage. On 404, it notes whether history was truncated. On 5xx, it masks internal error text.
   - **Why**: Explains missing, pending, or external records and truncated histories without leaking server internals.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/router.ts#createRouter`
     - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts#LlmWorkflowQueries`
7. **Register the frontend step extension.**
   - **What**: Legacy apps pass `temporalLlmStepExtension` via the `stepExtensions` prop. New Frontend System apps install `temporalLlmStepExtensionBlueprint` (`temporal-step-extension:temporal/llm`).
   - **Why**: Apps without AI workflows install neither package, and both frontend systems share one extension definition.
   - **Where**:
     - `plugins/temporal-module-llm/src/index.ts#temporalLlmStepExtension`
     - `plugins/temporal-module-llm/src/alpha.tsx#temporalLlmStepExtensionBlueprint`
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
8. **Render model cards, tool edges, and timeline columns.**
   - **What**: `temporalLlmStepExtension` renders custom model-call step nodes (`llmBoxTitle`, `llmStatsText`), dashed tool-call edges (styled with the `temporal-llm-tool-edge` class and CSS), and timeline token counts (`tokensText`).
   - **Why**: Surfaces agent reasoning steps directly inside the core graph and timeline views.
   - **Where**:
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
     - `plugins/temporal-module-llm/src/components/llmText.ts#llmStatsText`
9. **Inspect full model calls in `LlmPanel`.**
   - **What**: `LlmPanel` fetches the full record via `LlmCallClient` and truncates display text at `MAX_TEXT_CHARS` (50,000) and `MAX_ITEMS` (200). When a raw 404 indicates the backend module is not installed, it shows `LLM_MODULE_MISSING_MESSAGE`.
   - **Why**: Keeps the browser responsive on large prompts and gives operators a clear setup message on partial installs.
   - **Where**:
     - `plugins/temporal-module-llm/src/components/LlmPanel.tsx#LlmPanel`
     - `plugins/temporal-module-llm/src/api.ts#LlmCallClient`
     - `plugins/temporal-module-llm/src/api.ts#LLM_MODULE_MISSING_MESSAGE`

## Rules

| Rule                                                                                                                               | Guarding test                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The LLM model-call route validates `eventId`, checks read access, notes truncation on 404, and masks 5xx internals                 | `plugins/temporal-backend-module-llm/src/router.test.ts`, `plugins/temporal-backend-module-llm/src/llmRoutes.test.ts`, `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.test.ts` |
| Graph enricher recognizes Vercel AI SDK and OpenAI Agents calls and bounds inferred tool links                                     | `plugins/temporal-backend-module-llm/src/service/llm/llm.test.ts`                                                                                                                                   |
| The LLM frontend module registers its step extension in both frontend systems and surfaces `LLM_MODULE_MISSING_MESSAGE` on raw 404 | `plugins/temporal-module-llm/src/alpha.test.tsx`, `plugins/temporal-module-llm/src/components/llm.test.tsx`                                                                                         |

## Related

- [Glossary](../glossary.md)
- [Code tour 9: Optional modules overview](09-modules.md)
- [Code tour 4: Event History to step graph and progress](04-history-to-graph.md)
- [Task 13: Inspect LLM model and tool calls](../user-guide/13-inspect-llm-calls.md)
