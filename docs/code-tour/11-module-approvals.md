# Code tour 11: Approvals module

English | [繁體中文](../zh-TW/code-tour/11-module-approvals.md)

- **Covered paths**:
  - `plugins/temporal-module-approvals/src/index.ts`
  - `plugins/temporal-module-approvals/src/alpha.tsx`
  - `plugins/temporal-module-approvals/src/routes.ts`
  - `plugins/temporal-module-approvals/src/components/approvalModel.ts`
  - `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.tsx`
  - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx`
  - `plugins/temporal-module-approvals/src/components/TemporalPendingApprovalsCard.tsx`
- **Reference commit**: `5284fd2`
- **Reading depth**: `line-by-line`

## Question

How does `temporal-module-approvals` list pending approvals, filter them per user, and dispatch decisions?

## Summary

`temporal-module-approvals` is a frontend-only optional module that requires no extra backend package.

- **Catalog indexing**: The page reads `TemporalWorkflow` entities that declare `spec.approval` through `catalogApiRef`.
- **Workflow discovery**: It queries running workflows for each `(namespace, searchAttribute)` pair through `temporalApiRef`.
- **User filtering**: It compares `identityApiRef` ownership refs against `approvers` and `initiator` attributes to populate three tabs.
- **Decision dispatch**: `ApprovalDrawer` loads the optional `summaryQuery`, merges form values with `action.args` and `userField`, and sends a Signal or Update through `temporalApiRef`.

## Narrative

An approver opens `/temporal-approvals` from the sidebar. The page loads all `TemporalWorkflow` entities with `spec.approval` and queries Temporal for running executions whose `ApprovalPending` attribute is `true`. Under **Awaiting my approval**, the approver sees requests assigned to their user or group ref. They click **Review**, inspect the `summaryQuery` output in `ApprovalDrawer`, and click **Approve**. `buildDecisionArgs` overwrites `userField` with the signed-in user ref and sends the configured Update through `temporal-backend`.

## Diagram

![Approvals module inbox indexing, filtering, and drawer decision flow](../images/code-tour-11-module-approvals.excalidraw.svg)

## Step-by-step

1. **Mount the page and Home card in either frontend system.**
   - **What**: `alpha.tsx` exports `temporalApprovalsPage` via `PageBlueprint` at `/temporal-approvals`. `index.ts` exports `TemporalApprovalsPage`, `TemporalPendingApprovalsCard`, and `temporalApprovalsRouteRef` for legacy apps.
   - **Why**: Both frontend architectures render the same `TemporalApprovalsContent` component over `temporalApiRef`.
   - **Where**:
     - `plugins/temporal-module-approvals/src/alpha.tsx#temporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/index.ts#TemporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/routes.ts#temporalApprovalsRouteRef`
2. **Index catalog entities with `spec.approval`.**
   - **What**: `buildApprovalEntityIndex` maps each `TemporalWorkflow` entity by namespace, `workflowType`, and optional `taskQueue`. `collectNamespaceSearchAttributes` deduplicates the `(namespace, searchAttribute)` pairs to query.
   - **Why**: One pass builds the exact set of Visibility queries without scanning unrelated namespaces.
   - **Where**:
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#buildApprovalEntityIndex`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#collectNamespaceSearchAttributes`
3. **Fetch running candidates and match them to entities.**
   - **What**: `listApprovalCandidates` queries `temporalApiRef.listWorkflows` for each `(namespace, searchAttribute)` pair and records partial failures via `describeAttributeFailures`. `matchApprovalItemsByAttribute` pairs each run with its matching `spec.approval` entity.
   - **Why**: Partial namespace failures still show healthy approval queues alongside a clear warning banner.
   - **Where**:
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#listApprovalCandidates`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#matchApprovalItemsByAttribute`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#describeAttributeFailures`
4. **Filter rows by signed-in identity.**
   - **What**: `filterPendingApprovals` partitions items into **Awaiting my approval** (`isAwaitingMyApproval`), **Initiated by me** (`isInitiatedByUser`), and **All pending**. `resolveItemApprovers` prefers the per-run `approvers` search attribute and falls back to `spec.approval.approvers`.
   - **Why**: Users see only actionable items by default while keeping `spec.owner` separate from approval routing.
   - **Where**:
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#filterPendingApprovals`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#resolveItemApprovers`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#isAwaitingMyApproval`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#isInitiatedByUser`
5. **Load the request summary in `ApprovalDrawer`.**
   - **What**: Opening a row mounts `ApprovalDrawer`, which runs `spec.approval.summaryQuery` via `temporalApi.queryWorkflow`. If `summaryQuery` is omitted, the drawer falls back to the `workflowStarted` input from `/graph` and renders it with `PayloadView` (supporting browser-side Codec Server decoding).
   - **Why**: Approvers inspect structured request details before sending a decision, even on workflows without a custom query handler.
   - **Where**:
     - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx#ApprovalDrawer`
6. **Build decision arguments and dispatch Signal or Update.**
   - **What**: `toApprovalMessageDefinition` removes fixed `action.args` keys from the form schema. `buildDecisionArgs` merges values in strict order: `form -> action.args -> userField`. `ApprovalDrawer` calls `temporalApi.updateWorkflow` or `temporalApi.signalWorkflow` and displays a 403 error if the Permission Policy denies the caller.
   - **Why**: Prevents form input from forging fixed decision flags or `userField`, and keeps authorization enforced in `temporal-backend`.
   - **Where**:
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#toApprovalMessageDefinition`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#buildDecisionArgs`
     - `plugins/temporal-module-approvals/src/components/TemporalPendingApprovalsCard.tsx#TemporalPendingApprovalsCard`

## Rules

| Rule                                                                                                                                         | Guarding test                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `TemporalApprovalsPage` indexes `spec.approval` entities, queries each search attribute, and filters by `ownershipEntityRefs`                | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx` |
| `buildDecisionArgs` applies strict precedence `form -> action.args -> userField` so form fields cannot overwrite fixed args or user identity | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx` |
| `ApprovalDrawer` dispatches configured Signal or Update through `temporalApiRef` and surfaces 403 denials                                    | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx` |
| New Frontend System entry point registers `page:temporal/approvals` at `/temporal-approvals`                                                 | `plugins/temporal-module-approvals/src/alpha.test.tsx`                            |

## Related

- [Glossary](../glossary.md)
- [Code tour 9: Optional modules overview](09-modules.md)
- [Code tour 3: Operation request](03-operation-request.md)
- [Task 18: Approve or reject workflows](../user-guide/18-approve-workflows.md)
