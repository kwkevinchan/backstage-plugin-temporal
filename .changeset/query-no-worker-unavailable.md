---
'@kwkevinchan/backstage-plugin-temporal-backend': patch
---

A query is 503 No worker answered in time when the worker has stopped or the task queue has never had a worker. A query the workflow rejects, including because its state rejects queries, stays 409 The workflow rejected the query. Not every FailedPrecondition becomes 503. A deadline on a query stays 503.
