# @kwkevinchan/backstage-plugin-temporal-node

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
