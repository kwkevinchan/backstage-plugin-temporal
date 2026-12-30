---
'@kwkevinchan/backstage-plugin-temporal-backend': minor
---

Tighten the permission checks of operations. **Behavior change:**

- An operation on a workflow (signal, update, cancel, terminate, rerun, pause,
  unpause, query and custom actions) now also needs the permission on the entity
  the workflow records in `temporal.searchAttributes.entityRef`, when that is not
  the entity it is opened with.
- Starting a workflow from an entity now needs the entity to declare both a
  workflow type and a task queue.
