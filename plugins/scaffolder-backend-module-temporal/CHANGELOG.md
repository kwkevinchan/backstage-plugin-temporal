# @kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal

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

### Minor Changes

- 564092d: Automatically notify workflow approvers via `@backstage/plugin-notifications-node` when `temporal:workflow:start` starts a `TemporalWorkflow` entity declaring `spec.approval` and `temporal.approval.notifications.enabled` is `true`:

  - Prefers dynamic `input.approvers` over static `spec.approval.approvers`.
  - Links recipients to `/temporal-approvals` with the workflow title and initiator.
  - Supports per-step and per-workflow opt-out via `notifyApprovers: false` (and `spec.approval.notifyApprovers: false` in `TemporalTemplate` / `TemporalWorkflow`).
  - Best-effort and checkpointed: missing `@backstage/plugin-notifications-backend` logs a warning without failing workflow start.

### Patch Changes

- Updated dependencies [564092d]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.3.0

## 0.2.1

### Patch Changes

- @kwkevinchan/backstage-plugin-temporal-common@0.2.1
- @kwkevinchan/backstage-plugin-temporal-node@0.2.1

## 0.2.0

### Minor Changes

- a591323: Add explicit approver references (`spec.approval.approvers`, `temporal.searchAttributes.approvers`, `WorkflowStartRequest.approvers`, and `WorkflowSummary.approvers`) for inbox filtering and display on `/temporal-approvals`'s **Awaiting my approval** tab (never using `TemporalWorkflow.spec.owner` as approvers), and automatically inject `ApprovalPending` `true`/`false` Search Attribute upserts around approval `listen` tasks in `transpileTemporalTemplate`.

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.2.0

## 0.1.0

### Minor Changes

- First release of the Scaffolder backend module, with the template actions
  `temporal:workflow:start`, `temporal:workflow:wait` (until the workflow
  closes, or until a Bool search attribute is true), `temporal:workflow:signal`
  and `temporal:workflow:update`. They call the Temporal backend plugin as
  the user who runs the template, so its permission checks and audit records
  apply. `start`, `signal` and `update` refuse a task that does not run as a
  user unless `temporal.scaffolder.allowServiceWrites` is true, and fail with
  a message that says so when `temporal.control.enabled` is false in the
  Temporal backend.
