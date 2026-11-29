---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-react': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
'@kwkevinchan/backstage-plugin-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-backend-module-actions': patch
'@kwkevinchan/backstage-plugin-temporal-module-zigflow': patch
'@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal': patch
---

A workflow can be paused and unpaused when `temporal.control.pauseEnabled` is true. The routes are `POST .../runs/:runId/pause` and `.../unpause`, both checked with `temporal.workflow.pause`, and the details page shows Pause on a running workflow and Unpause on a paused one. The reason is optional. This needs Temporal Server 1.30 or newer with `frontend.WorkflowPauseEnabled`; an older server or a disabled flag answers 501, not 503. A paused workflow stays open: it cannot be rerun, queries and updates are rejected (409), signals are queued, and cancel and terminate still apply. `Paused` is a workflow status and a list filter. Overview counts still query `ExecutionStatus = 'Running'`.
