---
'@kwkevinchan/backstage-plugin-temporal-module-approvals': minor
---

Add the `/my-requests` personal requests overview page (`TemporalMyRequestsPage` / `temporalMyRequestsPage`) to `@kwkevinchan/backstage-plugin-temporal-module-approvals`. It merges the signed-in user's Scaffolder tasks and Temporal workflow runs, deduplicates `TemporalTemplate` launches into a single row pointing to the workflow detail page, displays status, live stage, and elapsed duration, and includes an Awaiting my approval tab with the approval drawer.
