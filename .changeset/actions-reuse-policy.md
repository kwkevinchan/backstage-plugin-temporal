---
'@kwkevinchan/backstage-plugin-temporal-backend-module-actions': minor
---

Expose `workflowIdReusePolicy` (`ALLOW_DUPLICATE`, `ALLOW_DUPLICATE_FAILED_ONLY`, `REJECT_DUPLICATE`) on `temporal:start-workflow`, add optional `temporal.actions.defaultWorkflowIdReusePolicy` configuration, and clarify in the `args` schema description that structured JSON objects or arrays must not be serialized into JSON strings.
