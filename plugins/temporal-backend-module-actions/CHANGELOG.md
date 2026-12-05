# @kwkevinchan/backstage-plugin-temporal-backend-module-actions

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
