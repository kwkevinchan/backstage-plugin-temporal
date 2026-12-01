# Code tour 4: Event History to step graph and progress

English | [繁體中文](../zh-TW/code-tour/04-history-to-graph.md)

- **Covered paths**:
  - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts`
  - `plugins/temporal-backend/src/services/graphSteps.ts`
  - `plugins/temporal-backend/src/services/graphProgress.ts`
  - `plugins/temporal-backend/src/services/graph.ts`
  - `plugins/temporal-backend/src/services/eventGroups.ts`
  - `plugins/temporal-backend/src/services/stepStatus.ts`
  - `plugins/temporal-backend-module-llm/src/service/`
  - `plugins/temporal-backend/src/services/convert.ts`
  - `plugins/temporal-backend/src/lib/payloads.ts`
  - `plugins/temporal-backend/src/lib/storageReference.ts`
- **Reference commit**: `f120ea7`
- **Reading depth**: `structure`

## Question

How does Event History turn into a step graph and progress summary?

## Summary

One step folder turns Temporal Event History into two outputs: a full detail
step graph and a lightweight list progress summary. `WorkflowHistoryReader`
paginates history up to a bounded event cap and reuses any cached close event
when history is truncated. `readSteps` folds lifecycle events into step nodes
in one pass, overlaying live Pending Activities from `describe`. Graph
enrichers registered through `temporalGraphExtensionPoint` (such as the
optional LLM module) annotate steps, `EventGroupCollector` rolls up nested
groups, and a two-pointer sweep caps transitive-reduced edges at 5,000. List
progress skips payloads, enrichers, event groups, and edges, and caches closed
runs in memory.

## Narrative

A workflow runs an AI agent that retries a flaky Activity, waits on a Timer,
starts a Child Workflow, and emits nested Event Groups. When a developer opens
the detail page, the backend reads up to 5,000 events. It folds related
scheduled, started, and completed events into one step node. It merges Pending
Activities from `describe` so an in-flight retry displays its attempt count and
last error. When `temporal-backend-module-llm` is installed, its graph enricher
detects model and tool calls and sums token usage per event group, and interval
ordering connects sequential and parallel steps.

## Diagram

![Event History to step graph and progress pipeline](../images/code-tour-04-history-to-graph.excalidraw.svg)

## Step-by-step

1. **Paginate Event History within strict caps.**
   - **What**: `WorkflowHistoryReader.readStepEvents` reads up to `MAX_STEP_EVENTS` (5,000 for graphs) or 1,000 events (for list progress), across at most `MAX_HISTORY_PAGES` (100) pages. When truncated on a failed run, it reuses the cached close event from `keepCloseEvent`.
   - **Why**: Keeps backend latency and memory bounded on huge histories while preserving accurate failure summaries.
   - **Where**:
     - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts#WorkflowHistoryReader`
     - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts#keepCloseEvent`
2. **Fold lifecycle events into steps and overlay Pending Activities.**
   - **What**: `readSteps` correlates Activity, Timer, Child Workflow, Update, Signal, and Pause/Unpause events into step nodes with `[first, last]` event spans. When `details: true`, it decodes payloads into `DecodedPayload` (detecting External Storage references first, then JSON, else `undecodable: true`) and overlays `pendingActivities` via `pendingActivityState`.
   - **Why**: Gives detail graphs and list progress one consistent step model while skipping payload work for lists.
   - **Where**:
     - `plugins/temporal-backend/src/services/graphSteps.ts#readSteps`
     - `plugins/temporal-backend/src/services/convert.ts#decodePayloads`
     - `plugins/temporal-backend/src/lib/storageReference.ts#referenceOf`
     - `plugins/temporal-common/src/types.ts#DecodedPayload`
3. **Run optional graph enrichers (for example, LLM model and tool calls).**
   - **What**: `buildWorkflowGraph` calls `enrichSteps` on each `TemporalGraphEnricher` that backend modules added through `temporalGraphExtensionPoint`; an enricher that throws is reported through `onEnricherError` and the core graph still builds. The optional `temporal-backend-module-llm` registers `createLlmGraphEnricher`, whose `readLlmSteps` runs `vercelAiSdkAdapter` and `openaiAgentsAdapter` via `readModelCall` and `readToolCall`, writes results under `node.extensions.llm`, and links tool steps by ID or bounded inference (`MAX_INFERRED_TOOL_REQUESTS = 2000`, `canonicalJson` depth 64).
   - **Why**: Keeps the core graph free of SDK-specific parsing; apps without AI workflows skip the LLM code entirely, and the adapters stay internal to the module.
   - **Where**:
     - `plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`
     - `plugins/temporal-node/src/alpha.ts#temporalGraphExtensionPoint`
     - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts#createLlmGraphEnricher`
     - `plugins/temporal-backend-module-llm/src/service/llm/llm.ts#readLlmSteps`
     - `plugins/temporal-backend-module-llm/src/service/llm/LlmAdapters.ts#readModelCall`
     - `plugins/temporal-backend-module-llm/src/service/llm/vercelAiSdk.ts#vercelAiSdkAdapter`
     - `plugins/temporal-backend-module-llm/src/service/llm/openaiAgents.ts#openaiAgentsAdapter`
4. **Build Event Group hierarchy and rollups.**
   - **What**: `EventGroupCollector.build` infers nesting via `inferEventGroupParents`, caps `MAX_EVENT_GROUPS` (1,000) and `MAX_GROUPS_PER_STEP` (32), and rolls up status via `stepsStatus`. When groups exist, each enricher's `enrichEventGroups` then runs; the LLM enricher writes token usage and model-call counts under `group.extensions.llm`.
   - **Why**: Produces collapsible loop and phase frames without trusting unbounded nesting, and keeps module-specific rollups out of the core group model.
   - **Where**:
     - `plugins/temporal-backend/src/services/eventGroups.ts#EventGroupCollector`
     - `plugins/temporal-backend/src/services/eventGroups.ts#inferEventGroupParents`
     - `plugins/temporal-backend/src/services/stepStatus.ts#stepsStatus`
5. **Compute run state, synthetic `Waiting` node, and `current` text.**
   - **What**: `readRunState` filters internal workflow tasks and reads `*Pending` search attributes via `waitingHint`. When a non-truncated running workflow has no open steps, it appends a synthetic `Waiting` node. It also counts `STEP_KINDS` and builds the `current` summary (`Paused`, `Failed at …`, or active steps).
   - **Why**: Explains immediately why a running workflow is idle instead of showing an empty gap.
   - **Where**:
     - `plugins/temporal-backend/src/services/graphProgress.ts#readRunState`
     - `plugins/temporal-backend/src/services/graphProgress.ts#waitingHint`
     - `plugins/temporal-backend/src/services/graphProgress.ts#buildWorkflowProgress`
6. **Build transitive-reduced interval edges.**
   - **What**: `buildWorkflowGraph` connects `A` to `B` when `A.last < B.first` with no step between them. A two-pointer sweep computes these edges up to `MAX_GRAPH_EDGES` (5,000).
   - **Why**: Shows true sequential and parallel structure cleanly in near-linear time on dense histories.
   - **Where**:
     - `plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`
     - `plugins/temporal-backend/src/services/graph.ts#MAX_GRAPH_EDGES`
7. **Attach run-chain position or serve cached list progress.**
   - **What**: `WorkflowQueries.graph` populates `runChain.index` and `total` when a run chain exists. `WorkflowListQueries.progress` calls `buildWorkflowProgress` (steps 1, 2 without details, and 5 only; no enrichers) and caches closed runs (never `Running`, `Paused`, or `Unknown`).
   - **Why**: Keeps list views responsive without repeating history reads for immutable closed executions.
   - **Where**:
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#WorkflowQueries`
     - `plugins/temporal-backend/src/services/WorkflowListQueries.ts#WorkflowListQueries`

## Rules

| Rule                                                                                                                                      | Guarding test                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| History reads stop at `MAX_STEP_EVENTS` (5,000) and `MAX_HISTORY_PAGES` (100) and reuse cached close events                               | `plugins/temporal-backend/src/services/WorkflowHistoryReader.test.ts`                                                                                                                                                                                                      |
| Step folding, Pending Activity overlay, synthetic `Waiting` node, Pause/Unpause events, and `MAX_GRAPH_EDGES` (5,000) cap hold            | `plugins/temporal-backend/src/services/graph.test.ts`, `plugins/temporal-backend/src/services/graphPerformance.test.ts`                                                                                                                                                    |
| `buildWorkflowProgress` agrees with `buildWorkflowGraph` counts and `current` text; closed runs cache while `Running` and `Paused` do not | `plugins/temporal-backend/src/services/graphProgress.test.ts`, `plugins/temporal-backend/src/services/WorkflowListQueries.progress.test.ts`, `plugins/temporal-backend/src/services/progressCache.test.ts`                                                                 |
| Event Groups respect caps (`1,000` groups, `32` per step), infer parent nesting, run enrichers, and keep `Paused` open                    | `plugins/temporal-backend/src/services/eventGroups.test.ts`, `plugins/temporal-backend/src/eventGroupRoutes.test.ts`                                                                                                                                                       |
| LLM module adapters bound inferred tool requests and cap `canonicalJson` depth at 64                                                      | `plugins/temporal-backend-module-llm/src/service/llm/adapters.test.ts`, `plugins/temporal-backend-module-llm/src/service/llm/llm.test.ts`, `plugins/temporal-backend-module-llm/src/service/llm/json.test.ts`, `plugins/temporal-backend-module-llm/src/llmRoutes.test.ts` |
| `DecodedPayload` masks undecodable/codec bytes and External Storage parser never fetches S3                                               | `plugins/temporal-backend/src/lib/payloads.test.ts`, `plugins/temporal-backend/src/lib/storageReference.test.ts`, `plugins/temporal-backend/src/services/convert.test.ts`                                                                                                  |

## Related

- [Glossary](../glossary.md)
- [Code tour 2: Read request](02-read-request.md)
- [Code tour 7: Graph layout](07-graph-layout.md)
