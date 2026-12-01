# @kwkevinchan/backstage-plugin-temporal-common

## 0.1.0

### Minor Changes

- First release of the shared library for the Temporal plugin.
  - `.`: permissions (`temporalPermissions`, `temporalWorkflowReadPermission`,
    `temporalWorkflowPausePermission` and the others), HTTP API types
    (including `Paused` status, `WorkflowStatusFilter`, decoded payload shells,
    and path builders), catalog annotation constants, and `TemporalWorkflow`
    entity helpers.
  - `./alpha`: experimental types (Event Groups, graph node/group extension
    helpers, and LLM call types) and internal helpers shared by the packages of
    this plugin.
