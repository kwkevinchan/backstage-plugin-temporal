---
'@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow': minor
'@kwkevinchan/backstage-plugin-temporal-common': patch
'@kwkevinchan/backstage-plugin-temporal-backend': patch
---

**Behavior change:** the definition endpoint returns only the error for a file
that is not a valid definition, without its text, parsed data or tasks. A file
of an unsupported DSL version no longer shows a graph.
