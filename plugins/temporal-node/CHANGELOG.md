# @kwkevinchan/backstage-plugin-temporal-node

## 0.6.1

### Patch Changes

- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [3764b4a]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [564092d]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0

## 0.2.1

### Patch Changes

- @kwkevinchan/backstage-plugin-temporal-common@0.2.1

## 0.2.0

### Minor Changes

- a591323: Add explicit approver references (`spec.approval.approvers`, `temporal.searchAttributes.approvers`, `WorkflowStartRequest.approvers`, and `WorkflowSummary.approvers`) for inbox filtering and display on `/temporal-approvals`'s **Awaiting my approval** tab (never using `TemporalWorkflow.spec.owner` as approvers), and automatically inject `ApprovalPending` `true`/`false` Search Attribute upserts around approval `listen` tasks in `transpileTemporalTemplate`.

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0

## 0.1.0

### Minor Changes

- First release of the Node library for the Temporal backend plugin.
  - `.`: `temporalServiceRef` (one shared Temporal connection, with TLS and
    bearer token authentication), `DefaultTemporalService`,
    `readTemporalServiceOptions`, `TemporalPluginClient`,
    `buildWorkflowUrl`, `continuedAsNewRunIdOf`, and
    `resolveWorkflowNamespace`.
  - `./alpha`: `temporalAccessServiceRef`, `temporalHistoryStepsServiceRef`,
    `temporalControlExtensionPoint`, `temporalGraphExtensionPoint`,
    `temporalWorkflowPermissionResourceRef`, `inCondition`, and `quote`.
