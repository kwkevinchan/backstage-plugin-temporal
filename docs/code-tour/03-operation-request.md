# Code tour 3: Operation request

English | [繁體中文](../zh-TW/code-tour/03-operation-request.md)

- **Covered paths**:
  - `plugins/temporal-backend/src/routes/controlRoutes.ts`
  - `plugins/temporal-backend/src/routes/shared.ts`
  - `plugins/temporal-backend/src/services/WorkflowCommands.ts`
  - `plugins/temporal-backend/src/repositories/TemporalWriteRepository.ts`
  - `plugins/temporal-backend/src/repositories/errors.ts`
  - `plugins/temporal-backend/src/services/ScheduleOwnership.ts`
  - `plugins/temporal-backend/src/repositories/TemporalScheduleRepository.ts`
- **Reference commit**: `df66215`
- **Reading depth**: `line-by-line`

## Question

How does an operation request check permissions, resolve the run chain, and write an audit event?

## Summary

Every control operation creates an audit event before any permission or input
check so denied and invalid attempts are logged. The route loads the workflow
with the read access check, then enforces the operation permission on both
primary and matched `TemporalWorkflow` entities. Chain operations (`cancel`,
`terminate`, `update`) address Temporal by `firstExecutionRunId` to reach the
latest Run without crossing into an unrelated chain. `WorkflowCommands` enforces
state guards and signal/update allowlists, while `TemporalWriteRepository`
applies deadlines and maps Temporal errors. Pause and Unpause routes mount
only when `temporal.control.pauseEnabled` is `true` and map unsupported server
responses to HTTP 501.

## Narrative

An operator clicks **Cancel** on an open workflow run and confirms the dialog.
The browser sends a `POST` request to the cancel endpoint. The backend opens an
audit event right away using sanitized URL parameters so a failure still leaves
a trace. It loads the run to confirm read access, checks
`temporal.workflow.cancel` on the owning entity, and resolves the chain's
`firstRunId`. The write repository sends `requestCancelWorkflowExecution` with
the operator's Backstage identity and maps chain-closed errors to HTTP 409.
Finally, the audit event closes as succeeded and the route returns HTTP 202.

## Diagram

![Operation request flow with permission, chain resolution, and audit](../images/code-tour-03-operation-request.excalidraw.svg)

## Step-by-step

1. **Open the audit event first.**
   - **What**: `audited` calls `auditor.createEvent` with `requestWorkflowMeta(req)` before loading the workflow or parsing the body. Invalid or overly long URL segments log as `<invalid>` (`INVALID_AUDIT_VALUE`).
   - **Why**: Denied attempts and malformed requests still produce a clean, non-injectable audit trail.
   - **Where**:
     - `plugins/temporal-backend/src/routes/controlRoutes.ts#createControlRouter`
     - `plugins/temporal-backend/src/routes/shared.ts#audited`
     - `plugins/temporal-backend/src/routes/shared.ts#requestWorkflowMeta`
     - `plugins/temporal-backend/src/routes/shared.ts#INVALID_AUDIT_VALUE`
2. **Load the workflow and confirm read access.**
   - **What**: Calls `loadRequestWorkflow` to authenticate the caller, validate path IDs, check read/list access, and describe the run (obtaining `workflow.firstRunId`).
   - **Why**: Every operation begins with the same ownership and namespace checks as reads, and never reveals whether a custom action ID exists before access passes.
   - **Where**: `plugins/temporal-backend/src/routes/shared.ts#loadRequestWorkflow`
3. **Check the operation permission (dual-entity when needed).**
   - **What**: `authorizeOnWorkflow` checks `temporal.workflow.cancel` (or the route's permission) on `context.entityRef`, and also on `matchedEntityRef` when they differ. Without `?entityRef=`, it re-verifies any search-attribute `workflow.entityRef` before trusting it, or requires an unconditional `ALLOW`.
   - **Why**: Prevents a caller with permission on a Component from bypassing stricter rules on a `TemporalWorkflow` it depends on, and stops spoofed search attributes.
   - **Where**: `plugins/temporal-backend/src/routes/shared.ts#authorizeOnWorkflow`
4. **Resolve the execution chain target and enrich audit metadata.**
   - **What**: Builds a `WorkflowChainRef` with `firstExecutionRunId: workflow.firstRunId` (falling back to `runId` if absent) and updates audit metadata with `workflowMeta` (`workflowType`, `scope`, `firstRunId`).
   - **Why**: Cancel, Terminate, and Update reach the live Run even after Continue-As-New, without hitting a newer unrelated execution sharing the same Workflow ID.
   - **Where**:
     - `plugins/temporal-backend/src/routes/shared.ts#workflowMeta`
     - `plugins/temporal-backend/src/repositories/TemporalWriteRepository.ts#WorkflowChainRef`
5. **Apply route state guards and dispatch through `WorkflowCommands`.**
   - **What**: `routes/controlRoutes.ts` enforces state preconditions (`assertCanReceiveSignal`, `assertAcceptsUpdate`, `assertClosed`, plus Pause/Unpause state guards). `WorkflowCommands` checks `checkSignal` and `checkUpdate` allowlists, then calls `WorkflowCommands.cancel` with caller identity (`backstage:<principal>`).
   - **Why**: Rejects invalid states before dispatch while keeping allowlists, update polling (`MAX_UPDATE_POLLS`), and schedule checks (`ScheduleOwnership.operable`) in services.
   - **Where**:
     - `plugins/temporal-backend/src/routes/controlRoutes.ts#createControlRouter`
     - `plugins/temporal-backend/src/services/WorkflowCommands.ts#WorkflowCommands`
     - `plugins/temporal-backend/src/services/ScheduleOwnership.ts#ScheduleOwnership`
6. **Send the Temporal write RPC and map errors.**
   - **What**: `TemporalWriteRepository.cancel` executes `requestCancelWorkflowExecution` under `TEMPORAL_DEADLINES.operation` (10 seconds) via `callTemporal`. Chain operations map gRPC `NOT_FOUND` to HTTP 409 via `mapChainCommandError`. Pause and Unpause map `UNIMPLEMENTED` or disabled-feature errors to HTTP 501 via `mapPauseError`.
   - **Why**: Distinguishes already-ended or replaced chains (`409`) and unsupported pause flags (`501`) from missing workflows (`404`).
   - **Where**:
     - `plugins/temporal-backend/src/repositories/TemporalWriteRepository.ts#TemporalWriteRepository`
     - `plugins/temporal-backend/src/repositories/errors.ts#mapChainCommandError`
     - `plugins/temporal-backend/src/repositories/errors.ts#mapPauseError`
     - `plugins/temporal-backend/src/repositories/errors.ts#mapCommandError`
7. **Finalize the audit event and send the response.**
   - **What**: On success, `audited` calls `event.success()` with resolved metadata (including `newWorkflowId`/`newRunId` for Rerun and `workflowId`/`runId` for Start) and returns `202 {}`. On any error, it calls `event.fail()` and rethrows.
   - **Why**: Guarantees every started audit event closes with its final outcome.
   - **Where**: `plugins/temporal-backend/src/routes/shared.ts#audited`

## Rules

| Rule                                                                                                                                                           | Guarding test                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every control operation and Query writes an audit event before permission and body validation; invalid URL params log `<invalid>`                              | `plugins/temporal-backend/src/controls.test.ts`, `plugins/temporal-backend/src/queryRoutes.test.ts`                                               |
| Operations check both `entityRef` and `matchedEntityRef` when they differ, and re-verify search-attribute `entityRef` when opened without `?entityRef=`        | `plugins/temporal-backend/src/controls.test.ts`, `plugins/temporal-backend/src/operationsWithoutEntityRef.test.ts`                                |
| Custom actions load and authorize the workflow before checking whether `actionId` exists                                                                       | `plugins/temporal-backend/src/controls.test.ts`                                                                                                   |
| Cancel, Terminate, and Update target `firstExecutionRunId` when present, mapping chain `NOT_FOUND` to `409`                                                    | `plugins/temporal-backend/src/repositories/TemporalWriteRepository.test.ts`, `plugins/temporal-backend/src/repositories/errors.test.ts`           |
| Pause and Unpause routes mount only when `temporal.control.pauseEnabled` is `true`, require `temporal.workflow.pause`, and map unsupported servers to `501`    | `plugins/temporal-backend/src/controls.test.ts`, `plugins/temporal-backend/src/repositories/errors.test.ts`                                       |
| `WorkflowCommands` enforces `allowedSignals` and `allowedUpdates`, polls Updates up to 5 times, and strips `Temporal*` attributes on Rerun                     | `plugins/temporal-backend/src/services/WorkflowCommands.test.ts`, `plugins/temporal-backend/src/repositories/TemporalWriteRepository.test.ts`     |
| Schedule operations require `temporal.workflow.start` on the owning entity, or both `canListAll` and unconditional `temporal.workflow.start` without an entity | `plugins/temporal-backend/src/services/ScheduleOwnership.test.ts`, `plugins/temporal-backend/src/repositories/TemporalScheduleRepository.test.ts` |

## Related

- [Glossary](../glossary.md)
- [Code tour 2: Read request](02-read-request.md)
- [Code tour 5: Security boundaries](05-security.md)
- [Code tour 9: Optional modules](09-modules.md)
