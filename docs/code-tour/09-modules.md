# Code tour 9: Optional modules

English | [繁體中文](../zh-TW/code-tour/09-modules.md)

- **Covered paths**:
  - `plugins/temporal-node/src/client.ts`
  - `plugins/temporal-module-approvals/src/`
  - `plugins/temporal-backend-module-zigflow/src/`
  - `plugins/temporal-module-zigflow/src/`
  - `plugins/scaffolder-backend-module-temporal/src/`
  - `plugins/scaffolder-module-temporal/src/`
  - `plugins/temporal-backend-module-actions/src/`
  - `plugins/temporal-backend-module-llm/src/`
  - `plugins/temporal-module-llm/src/`
  - `plugins/temporal/src/ui.ts`
- **Reference commit**: `df66215`
- **Reading depth**: `line-by-line`

## Question

How do the Approvals, Zigflow, Scaffolder, Actions, and LLM modules connect to the core plugin?

## Summary

The eight optional modules connect to the core plugin only through public boundaries: `temporal-common`, `temporal-node`, `temporal-react`, `temporal/ui`, and `temporalPlugin` (for Zigflow's legacy tab). Each module family also has its own dedicated deep-dive page:

- **Approvals ([Code tour 11](11-module-approvals.md))**: Reads `spec.approval` from catalog `TemporalWorkflow` entities, then queries runs and sends decisions through `temporalApiRef`. Uses `temporal/ui` for forms and payload display.
- **Scaffolder ([Code tour 12](12-module-scaffolder.md))**: Calls `/api/temporal/...` through `TemporalPluginClient` with `onBehalfOf` tokens so core permissions and audits apply (`allowServiceWrites: false` by default). The frontend provides the workflow picker and redirects finished tasks to `temporalWorkflowUrl`.
- **Actions Registry ([Code tour 13](13-module-actions.md))**: Exposes five AI and MCP actions over `TemporalPluginClient` so core permissions and audits apply (`allowServiceWrites: false` by default). Strips payloads in `get-workflow` and masks 5xx errors.
- **Zigflow ([Code tour 14](14-module-zigflow.md))**: Mounts its sandboxed definition route on `pluginId: 'temporal'` with `temporalAccessServiceRef`, and overlays live run state onto parsed YAML via `temporal/ui`.
- **LLM ([Code tour 15](15-module-llm.md))**: Registers a graph enricher via `temporalGraphExtensionPoint`, reads steps through `temporalHistoryStepsServiceRef`, and extends the graph, drawer, and timeline as a step extension.

## Narrative

A developer picks an approval workflow in a Software Template, starts it, waits
for approval, and opens its YAML definition tab. The Scaffolder backend action
verifies the initiator is a user principal and calls the core Temporal backend
over HTTP on the user's behalf. While the workflow runs, an approver opens
`/temporal-approvals` to inspect the summary query and approve it, while
`temporal:workflow:wait` polls its status and `ApprovalPending` attribute,
staying patient even if the workflow is paused. When the user opens the
**Definition** tab, the Zigflow backend validates permissions, enforces URL
allowlists, and parses YAML within alias and depth bounds. The frontend then
overlays the active run's steps onto the definition diagram.

## Diagram

![How Approvals, Scaffolder, Actions, Zigflow, and LLM modules connect to the core plugin](../images/code-tour-09-modules.excalidraw.svg)

## Step-by-step

1. **Pick a workflow, trigger a Scaffolder start action, and redirect on completion.**
   - **What**: `TemporalWorkflowPicker` queries `temporalApiRef` as the signed-in user. On template execution, `createTemporalWorkflowStartAction` (`temporal:workflow:start`) rejects non-user principals unless `temporal.scaffolder.allowServiceWrites` is `true`, then starts the run inside `ctx.checkpoint` with a deterministic workflow ID, `REJECT_DUPLICATE`, and optional `approvers`. When a task finishes with `output.temporalWorkflowUrl`, `TemporalTemplateOutputs` (legacy) or `temporalTasksAutoRedirectExtension` (`./alpha`) checks via `extractSafeTemporalRedirectTarget` that it is a same-origin `http(s)` link to the Temporal page, strips the app basename, and navigates to the run.
   - **Why**: Prevents service tokens from bypassing user policies, avoids duplicate starts on retries, and safely redirects users without open-redirect risks.
   - **Where**:
     - `plugins/scaffolder-module-temporal/src/components/TemporalWorkflowPicker.tsx#TemporalWorkflowPicker`
     - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx#TemporalTemplateOutputs`
     - `plugins/scaffolder-module-temporal/src/alpha.ts#temporalTasksAutoRedirectExtension`
     - `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowStartAction`
2. **Delegate HTTP requests on behalf of the caller.**
   - **What**: `TemporalPluginClient` exchanges caller credentials via `auth.getPluginRequestToken({ onBehalfOf, targetPluginId: 'temporal' })` and calls `/api/temporal/...`, mapping raw control-route 404s to `CONTROL_DISABLED_MESSAGE`.
   - **Why**: Keeps all authorization, namespace allowlists, search attributes, and audit logging centralized in `temporal-backend`.
   - **Where**:
     - `plugins/temporal-node/src/client.ts#TemporalPluginClient`
     - `plugins/temporal-node/src/client.ts#CONTROL_DISABLED_MESSAGE`
3. **Wait for completion or search attribute and send approval.**
   - **What**: `createTemporalWorkflowWaitAction` (`temporal:workflow:wait`) resolves namespaces via `resolveWorkflowNamespace` and polls with exponential backoff (5 s to 30 s, max 3,600 s). It follows `ContinuedAsNew` chains, waits through `Paused`, and matches scalar `true` or `[true]` on `untilSearchAttribute`. Approval actions (`temporal:workflow:signal`, `temporal:workflow:update`) enforce the same `allowServiceWrites` guard.
   - **Why**: Supports untyped TypeScript SDK search attributes (`[true]`) and long-running human approvals safely.
   - **Where**:
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowWaitAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowSignalAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowUpdateAction`
     - `plugins/temporal-node/src/workflowNamespace.ts#resolveWorkflowNamespace`
4. **Expose AI and MCP actions through Backstage's actions registry.**
   - **What**: `temporalActionsModule` registers 5 actions (`list-workflows`, `get-workflow`, `start-workflow`, `signal-workflow`, `update-workflow`) via `registerTemporalActions`. It blocks non-user writes unless `temporal.actions.allowServiceWrites` is `true`, strips payloads and stack traces in `get-workflow`, and sanitizes 5xx errors.
   - **Why**: Lets AI agents and MCP clients interact with Temporal through the same permission and audit pipeline as humans.
   - **Where**:
     - `plugins/temporal-backend-module-actions/src/module.ts#temporalActionsModule`
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
5. **Serve sandboxed Zigflow YAML definitions.**
   - **What**: `temporalModuleZigflow` mounts `GET /entities/:kind/:namespace/:name/definition`, checks `temporal.workflow.read` via `temporalAccessServiceRef`, and resolves targets with `resolveDefinitionTarget` (rejecting control characters and `%3f`/`%23`). It enforces `temporal.definitions.allow`, `readFileLimited` (`realpath` + `O_NOFOLLOW`), cache and rate limits, and YAML bounds (`parseDefinition`, `MAX_ALIAS_COUNT = 20`).
   - **Why**: Eliminates SSRF, symlink races, and YAML bombs without coupling Zigflow to `temporal-backend` internals.
   - **Where**:
     - `plugins/temporal-backend-module-zigflow/src/module.ts#temporalModuleZigflow`
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts#resolveDefinitionTarget`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#parseDefinition`
6. **Build and lay out the Zigflow definition graph.**
   - **What**: `EntityTemporalDefinitionContentPage` injects `DefinitionClient` as `DefinitionSource` into `DefinitionContent`. `buildDefinitionGraph` turns Serverless Workflow tasks into nodes and edges. `DefinitionGraph` lays them out top-to-bottom via `temporal/ui`'s `layoutSteps` and `GraphCanvas`, catching `RangeError` so the YAML view stays usable.
   - **Why**: Reuses core graph components cleanly while keeping UI components decoupled from transport.
   - **Where**:
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContentPage.tsx#EntityTemporalDefinitionContentPage`
     - `plugins/temporal-module-zigflow/src/components/definition/dslGraph.ts#buildDefinitionGraph`
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.tsx#DefinitionGraph`
     - `plugins/temporal/src/ui.ts#layoutSteps`
7. **Overlay live run state onto definition tasks.**
   - **What**: `DefinitionContent` fetches recent runs and the selected run's graph via `temporalApiRef`, then maps deterministic task identities (`taskIdentities`, skipping ambiguous duplicates). `overlayRun` colors each task node and marks unmatched tasks `Unknown` when history is truncated.
   - **Why**: Connects static YAML definitions directly to live Temporal execution progress.
   - **Where**:
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.tsx#DefinitionContent`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#taskIdentities`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#overlayRun`
8. **Recognize and inspect LLM model and tool calls.**
   - **What**: `temporalModuleLlm` adds `createLlmGraphEnricher` through `temporalGraphExtensionPoint`, so graphs gain `extensions.llm` on model-call and tool-call steps and on event groups. It also mounts `GET .../runs/:runId/llm-calls/:eventId`, which authorizes through `temporalAccessServiceRef.loadWorkflow` and reads parsed steps through `temporalHistoryStepsServiceRef` in `LlmWorkflowQueries.llmCall`. On the frontend, `temporalLlmStepExtension` (legacy `stepExtensions` prop, or `temporalLlmStepExtensionBlueprint` in the new frontend system) renders model-call nodes, dashed tool-call edges, timeline icons and token columns, and `LlmPanel` fetches the full record through `LlmCallClient`.
   - **Why**: Apps without AI workflows install neither package; both modules work only through `temporal-node/alpha` and `temporal-react` contracts, and the frontend reports a clear `LLM_MODULE_MISSING_MESSAGE` when only the frontend module is installed.
   - **Where**:
     - `plugins/temporal-backend-module-llm/src/module.ts#temporalModuleLlm`
     - `plugins/temporal-backend-module-llm/src/router.ts#createRouter`
     - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts#LlmWorkflowQueries`
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
     - `plugins/temporal-module-llm/src/components/LlmPanel.tsx#LlmPanel`
     - `plugins/temporal-module-llm/src/api.ts#LlmCallClient`
9. **List and decide pending workflow approvals in `/temporal-approvals`.**
   - **What**: `TemporalApprovalsPage` (or `temporalApprovalsPage` in `./alpha`, plus `TemporalPendingApprovalsCard` for Home pages) indexes `TemporalWorkflow` catalog entities with `spec.approval`, queries running workflows matching each `searchAttribute` via `temporalApiRef`, and filters by **Awaiting my approval**, **Initiated by me**, or **All pending** using `ownershipEntityRefs` and `approvers` / `initiator` attributes. Opening a row mounts `ApprovalDrawer`, which runs the optional `summaryQuery` and sends the configured `approve` or `reject` message through `temporalApiRef`; `temporal-backend` checks `temporal.workflow.signal` or `temporal.workflow.update` on submit, and the drawer shows a 403 error when the user lacks it.
   - **Why**: Gives approvers a dedicated inbox without requiring a separate backend module or bypassing `temporal-backend` Signal/Update permissions and audit events.
   - **Where**:
     - `plugins/temporal-module-approvals/src/alpha.tsx#temporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.tsx#TemporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx#ApprovalDrawer`
     - `plugins/temporal-module-approvals/src/components/TemporalPendingApprovalsCard.tsx#TemporalPendingApprovalsCard`

## Rules

| Rule                                                                                                                                        | Guarding test                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalPluginClient` delegates caller tokens, maps 401 and disabled-control 404, and reads `continuedAsNewRunIdOf`                        | `plugins/temporal-node/src/client.test.ts`, `plugins/temporal-backend/src/temporalPluginClient.backend.test.ts`                                                                                                                 |
| `temporal.scaffolder.allowServiceWrites` defaults to `false`; write actions block non-user callers while `wait` allows them                 | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`, `plugins/scaffolder-backend-module-temporal/src/module.test.ts`                                                                                               |
| `temporal:workflow:wait` accepts both `true` and `[true]` for boolean search attributes and keeps waiting on `Paused`                       | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`, `plugins/scaffolder-backend-module-temporal/src/actions.backend.test.ts`                                                                                      |
| `temporal.actions.allowServiceWrites` defaults to `false` on non-readOnly actions; `get-workflow` strips payloads and 5xx internals         | `plugins/temporal-backend-module-actions/src/actions.test.ts`, `plugins/temporal-backend-module-actions/src/module.test.ts`, `plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                              |
| Zigflow rejects `%3f`/`%23`, enforces URL allowlists, `realpath`/`O_NOFOLLOW`, rate limits, and YAML `RangeError` bounds                    | `plugins/temporal-backend-module-zigflow/src/service/definition.test.ts`, `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.rangeError.test.ts`, `plugins/temporal-backend-module-zigflow/src/router.test.ts` |
| `DefinitionGraph` catches `RangeError` from `layoutSteps` and TB coordinates match `definitionLayoutBaseline.ts`                            | `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.test.tsx`, `plugins/temporal-module-zigflow/src/components/definition/definition.test.ts`                                                            |
| Zigflow tab components receive `DefinitionSource` as a prop rather than creating a client                                                   | `.dependency-cruiser.cjs` (`yarn lint:deps`), `plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.test.tsx`                                                                                            |
| `TemporalWorkflowPicker` deduplicates workflows and task auto-redirect only navigates to same-origin `http(s)` URLs                         | `plugins/scaffolder-module-temporal/src/picker.test.tsx`, `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.test.tsx`, `plugins/scaffolder-module-temporal/src/alpha.test.tsx`                    |
| The LLM model-call route validates `eventId`, checks read access, notes truncation on 404, and masks 5xx internals                          | `plugins/temporal-backend-module-llm/src/router.test.ts`, `plugins/temporal-backend-module-llm/src/llmRoutes.test.ts`, `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.test.ts`                             |
| The LLM frontend module registers its step extension in both frontend systems                                                               | `plugins/temporal-module-llm/src/alpha.test.tsx`, `plugins/temporal-module-llm/src/components/llm.test.tsx`                                                                                                                     |
| `TemporalApprovalsPage` matches `spec.approval` entities, filters by `ownershipEntityRefs`, dispatches messages, and surfaces 403 on submit | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx`, `plugins/temporal-module-approvals/src/alpha.test.tsx`                                                                                       |

## Related

- [Glossary](../glossary.md)
- [Code tour 1: Package map](01-map.md)
- [Code tour 5: Security boundaries](05-security.md)
- [Code tour 7: Graph layout](07-graph-layout.md)
