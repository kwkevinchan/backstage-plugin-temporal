---
'@kwkevinchan/backstage-plugin-temporal-backend': patch
---

A custom `getConnection` that fails to open is logged at warn, with the call category, namespace and error name only, and the request is still answered with 503 Temporal is not reachable. Connection settings and key material are not logged. A successful workflow-start audit event includes the workflow ID and run ID of the execution that was created, including an ID the backend generated. A successful workflow-rerun audit event records that execution as `newWorkflowId` and `newRunId`, and keeps the source run on `workflowId` and `runId`. The alpha entry point keeps its package documentation in the published declarations.
