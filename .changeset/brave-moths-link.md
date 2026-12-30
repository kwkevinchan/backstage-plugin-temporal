---
'@kwkevinchan/backstage-plugin-temporal-common': patch
'@kwkevinchan/backstage-plugin-temporal': patch
'@kwkevinchan/backstage-plugin-scaffolder-module-temporal': minor
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

**Behavior change:** the automatic redirect after a Scaffolder task, and the
links of finished tasks on My Requests, only go to same-origin pages under the
Temporal page (`/temporal`, or `temporal.pagePath`).
