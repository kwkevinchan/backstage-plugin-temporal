---
'@kwkevinchan/backstage-plugin-temporal-common': patch
'@kwkevinchan/backstage-plugin-temporal-react': patch
'@kwkevinchan/backstage-plugin-temporal-backend': patch
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

**Behavior change:** the approvals pages use the `TemporalWorkflow` entity a run
records, else the one of its namespace, workflow type and task queue. When more
than one matches, no decision is offered. The drawer shows the entity, the
message and its fixed arguments before sending.
