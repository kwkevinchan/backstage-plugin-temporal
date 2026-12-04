---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-node': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
'@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

Add explicit approver references (`spec.approval.approvers`, `temporal.searchAttributes.approvers`, `WorkflowStartRequest.approvers`, and `WorkflowSummary.approvers`) for inbox filtering and display on `/temporal-approvals`'s **Awaiting my approval** tab (never using `TemporalWorkflow.spec.owner` as approvers), and automatically inject `ApprovalPending` `true`/`false` Search Attribute upserts around approval `listen` tasks in `transpileTemporalTemplate`.
