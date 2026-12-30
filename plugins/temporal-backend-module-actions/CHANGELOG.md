# @kwkevinchan/backstage-plugin-temporal-backend-module-actions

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

### Minor Changes

- 1dc6951: Expose `workflowIdReusePolicy` (`ALLOW_DUPLICATE`, `ALLOW_DUPLICATE_FAILED_ONLY`, `REJECT_DUPLICATE`) on `temporal:start-workflow`, add optional `temporal.actions.defaultWorkflowIdReusePolicy` configuration, and clarify in the `args` schema description that structured JSON objects or arrays must not be serialized into JSON strings.
- d7e6d46: `temporal:get-workflow` returns `reauthRequired: true` while a running run waits for its initiator to sign in again (`ReauthPending` search attribute is true), in the same way it returns `inputRequired` from `ApprovalPending`.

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

- 4634dd6: `temporal:get-workflow` now returns `inputRequired` and `awaited` while a running workflow waits for approval (its `ApprovalPending` search attribute is true; `ApprovalGroups`, or the approvers of the run, name who has to approve). It can also return a bounded plain-text `summary` and up to 20 `artifacts` with `http`/`https` links for a completed run. This is off by default: set `temporal.actions.resultSummary.workflowTypes` to the workflow types whose result may be read. The result is read as the caller, only the agreed fields are returned, and any failure to read it leaves them out. The attribute names are `ApprovalPending` and `ApprovalGroups`. The field names match the `preset: temporal` of `backstage-plugin-ai-chat`, and the output is unchanged for a caller that does not use them.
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

- First release of the backend module that registers Temporal actions in the
  Backstage actions registry: `list-workflows`, `get-workflow`,
  `start-workflow`, `signal-workflow` and `update-workflow`. AI assistants
  and MCP clients call them as the caller, with the permission checks and
  audit records of the workflow pages. The actions that change workflows are
  not `readOnly`, so a caller can ask a person first, and they refuse a
  service principal unless `temporal.actions.allowServiceWrites` is true.
