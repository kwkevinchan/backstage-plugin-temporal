# Code tour 12: Scaffolder modules

English | [繁體中文](../zh-TW/code-tour/12-module-scaffolder.md)

- **Covered paths**:
  - `plugins/scaffolder-module-temporal/src/index.ts`
  - `plugins/scaffolder-module-temporal/src/alpha.ts`
  - `plugins/scaffolder-module-temporal/src/components/TemporalWorkflowPicker.tsx`
  - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx`
  - `plugins/scaffolder-backend-module-temporal/src/module.ts`
  - `plugins/scaffolder-backend-module-temporal/src/actions.ts`
  - `plugins/temporal-node/src/client.ts`
  - `plugins/temporal-node/src/workflowNamespace.ts`
- **Reference commit**: `5284fd2`
- **Reading depth**: `line-by-line`

## Question

How do the Scaffolder frontend and backend modules pick workflows, delegate actions, wait for completion, and redirect tasks?

## Summary

The two Scaffolder modules connect Backstage Software Templates to Temporal without calling Temporal gRPC directly.

- **Workflow picker**: `TemporalWorkflowPicker` queries `temporalApiRef` as the signed-in user and deduplicates runs by `workflowId`.
- **Delegated backend actions**: `scaffolderTemporalModule` registers four `temporal:workflow:*` actions that call `/api/temporal/...` through `TemporalPluginClient` with `onBehalfOf` tokens.
- **Write protection**: Write actions reject non-user principals by default (`temporal.scaffolder.allowServiceWrites: false`), while `wait` allows service callers.
- **Task auto-redirect**: When a template defines `output.temporalWorkflowUrl`, the frontend validates same-origin `http(s)` URLs and navigates to the run.

## Narrative

A developer opens a Software Template, selects a workflow in `TemporalWorkflowPicker`, and runs the template. The Scaffolder backend runs `temporal:workflow:start`, confirms the caller is a user principal, and starts the workflow inside `ctx.checkpoint` with `REJECT_DUPLICATE`. The action outputs `workflowUrl` alongside `namespace`, `workflowId`, and `runId`. Standard Software Templates map `output.temporalWorkflowUrl` from `${{ steps.<id>.output.workflowUrl }}`. Only `kind: TemporalTemplate` adds `output.temporalWorkflowUrl` automatically. The frontend redirect observer then verifies the URL origin and opens the new workflow page. Templates that wait for approval run `temporal:workflow:wait`, which polls with exponential backoff across `ContinuedAsNew` chains and `Paused` states.

## Diagram

![Scaffolder frontend picker, backend actions, TemporalPluginClient delegation, and task auto-redirect](../images/code-tour-12-module-scaffolder.excalidraw.svg)

## Step-by-step

1. **Pick a workflow in the template form.**
   - **What**: `TemporalWorkflowPicker` calls `temporalApiRef` as the signed-in user, applies optional `entityRef` and status filters, and deduplicates rows by `workflowId`. `alpha.ts` exposes `temporalWorkflowPickerFormField`, and `index.ts` exports `TemporalWorkflowPickerFieldExtension`.
   - **Why**: Keeps form choices scoped to workflows the signed-in user can read without depending on the core `temporal` package.
   - **Where**:
     - `plugins/scaffolder-module-temporal/src/components/TemporalWorkflowPicker.tsx#TemporalWorkflowPicker`
     - `plugins/scaffolder-module-temporal/src/alpha.ts#temporalWorkflowPickerFormField`
     - `plugins/scaffolder-module-temporal/src/index.ts#TemporalWorkflowPickerFieldExtension`
2. **Start a workflow with write-guard and checkpoint protection.**
   - **What**: `createTemporalWorkflowStartAction` (`temporal:workflow:start`) blocks non-user principals unless `temporal.scaffolder.allowServiceWrites` is `true`. It runs inside `ctx.checkpoint` with a deterministic Workflow ID, `REJECT_DUPLICATE`, and optional `approvers`, then outputs `namespace`, `workflowId`, `runId`, and `workflowUrl`.
   - **Why**: Prevents service tokens from bypassing user policies and prevents duplicate runs when Scaffolder retries a step.
   - **Where**:
     - `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowStartAction`
3. **Delegate every HTTP call through `TemporalPluginClient`.**
   - **What**: `TemporalPluginClient` exchanges caller credentials via `auth.getPluginRequestToken({ onBehalfOf, targetPluginId: 'temporal' })` and calls `/api/temporal/...`. It maps raw control-route 404 responses to `CONTROL_DISABLED_MESSAGE`.
   - **Why**: Keeps permissions, namespace allowlists, search attributes, and audit logs centralized in `temporal-backend`, even when Scaffolder runs on a separate backend.
   - **Where**:
     - `plugins/temporal-node/src/client.ts#TemporalPluginClient`
     - `plugins/temporal-node/src/client.ts#CONTROL_DISABLED_MESSAGE`
4. **Poll for completion or a search attribute.**
   - **What**: `createTemporalWorkflowWaitAction` (`temporal:workflow:wait`) resolves the namespace via `resolveWorkflowNamespace` and polls with exponential backoff (5 s to 30 s, max 3,600 s). It follows `ContinuedAsNew` chains, keeps waiting on `Paused`, and matches both `true` and `[true]` on `untilSearchAttribute`.
   - **Why**: Supports long-running human approvals and untyped TypeScript SDK search attributes safely.
   - **Where**:
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowWaitAction`
     - `plugins/temporal-node/src/workflowNamespace.ts#resolveWorkflowNamespace`
5. **Send signals or updates from template steps.**
   - **What**: `createTemporalWorkflowSignalAction` (`temporal:workflow:signal`) and `createTemporalWorkflowUpdateAction` (`temporal:workflow:update`) enforce the same `allowServiceWrites` guard and validate message names (`MAX_MESSAGE_NAME_LENGTH = 200`).
   - **Why**: Applies identical write security to every mutating Scaffolder action.
   - **Where**:
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowSignalAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowUpdateAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#MAX_MESSAGE_NAME_LENGTH`
6. **Redirect finished tasks to `output.temporalWorkflowUrl`.**
   - **What**: `TemporalTemplateOutputs` (legacy) and `temporalTasksAutoRedirectExtension` (`./alpha` sub-page wrapper) observe finished tasks whose template defines `output.temporalWorkflowUrl`. Standard Software Templates map `temporalWorkflowUrl: ${{ steps.<id>.output.workflowUrl }}`. Only `kind: TemporalTemplate` adds `output.temporalWorkflowUrl` automatically. `extractSafeTemporalRedirectTarget` verifies the URL is a same-origin `http(s)` URL, strips any app basename, and navigates inside the SPA.
   - **Why**: Sends users straight to their new workflow while blocking open redirects to external origins or unsafe schemes.
   - **Where**:
     - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx#extractSafeTemporalRedirectTarget`
     - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx#TemporalTemplateOutputs`
     - `plugins/scaffolder-module-temporal/src/alpha.ts#temporalTasksAutoRedirectExtension`

## Rules

| Rule                                                                                                                        | Guarding test                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `TemporalPluginClient` delegates caller tokens, maps 401 and disabled-control 404, and reads `continuedAsNewRunIdOf`        | `plugins/temporal-node/src/client.test.ts`, `plugins/temporal-backend/src/temporalPluginClient.backend.test.ts`                            |
| `temporal.scaffolder.allowServiceWrites` defaults to `false`; write actions block non-user callers while `wait` allows them | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`, `plugins/scaffolder-backend-module-temporal/src/module.test.ts`          |
| `temporal:workflow:wait` accepts both `true` and `[true]` for boolean search attributes and keeps waiting on `Paused`       | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`, `plugins/scaffolder-backend-module-temporal/src/actions.backend.test.ts` |
| `TemporalWorkflowPicker` deduplicates workflows and queries `temporalApiRef` as the signed-in user                          | `plugins/scaffolder-module-temporal/src/picker.test.tsx`, `plugins/scaffolder-module-temporal/src/alpha.test.tsx`                          |
| `extractSafeTemporalRedirectTarget` accepts only same-origin `http(s)` URLs and strips the app basename                     | `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.test.tsx`                                                  |

## Related

- [Glossary](../glossary.md)
- [Code tour 9: Optional modules overview](09-modules.md)
- [Code tour 5: Security boundaries](05-security.md)
- [Task 14: Start a workflow from a Software Template](../user-guide/14-start-from-template.md)
