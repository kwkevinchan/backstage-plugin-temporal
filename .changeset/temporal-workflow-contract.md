---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
---

Support optional versioned JSON Schema contracts (`spec.contract`) on `TemporalWorkflow` entities (`version` and `operations[]` with `name`, `description`, `inputSchema`, and `outputSchema`), validated by `TemporalWorkflowEntityProcessor` and readable via `getTemporalWorkflowContract`.
