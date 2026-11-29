---
'@kwkevinchan/backstage-plugin-temporal-common': patch
'@kwkevinchan/backstage-plugin-temporal-backend': patch
'@kwkevinchan/backstage-plugin-temporal-react': patch
'@kwkevinchan/backstage-plugin-temporal': patch
'@kwkevinchan/backstage-plugin-temporal-node': patch
'@kwkevinchan/backstage-plugin-scaffolder-module-temporal': patch
---

Path builders reject an empty segment and the dot segments `.` and `..`, so a relative path is not normalized onto a different route. Workflow, run, and schedule IDs of `.` or `..` are rejected. `runWorkflowAction` accepts a JSON object or array. Workflow list filters use `WorkflowStatusFilter`, which leaves out `Unknown`.
