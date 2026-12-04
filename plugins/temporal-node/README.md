# @kwkevinchan/backstage-plugin-temporal-node

Node library for backend plugins and backend modules that integrate with the
unofficial Backstage Temporal plugin:

- `.` (`@kwkevinchan/backstage-plugin-temporal-node`): `temporalServiceRef`
  (shared Temporal connection service), `DefaultTemporalService`,
  `readTemporalServiceOptions`, `TemporalPluginClient`, `buildWorkflowUrl`,
  `continuedAsNewRunIdOf`, and `resolveWorkflowNamespace`.
- `./alpha` (`@kwkevinchan/backstage-plugin-temporal-node/alpha`):
  `temporalAccessServiceRef`, `temporalHistoryStepsServiceRef`,
  `temporalControlExtensionPoint`, `temporalGraphExtensionPoint`,
  `temporalWorkflowPermissionResourceRef`, `inCondition`, and `quote`.

See the [repository README](https://github.com/kwkevinchan/backstage-plugin-temporal#readme) and
[public interfaces](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md) for usage.
