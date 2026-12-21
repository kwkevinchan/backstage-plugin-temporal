---
'@kwkevinchan/backstage-plugin-temporal-common': minor
'@kwkevinchan/backstage-plugin-temporal-backend': minor
'@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker': minor
---

Add `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker` and opt-in `spec.scaffolderExecution: in-process` support for `TemporalTemplate` entities. Embedded `scaffolder:` blocks now run directly inside the Backstage backend process through the `executeScaffolderBlock` Temporal activity with block hash verification, JSON Schema parameter validation, an explicit action allowlist (empty by default), checkpoint heartbeating, and a custom action extension point, without emitting hidden `internal-only` execution templates or requiring static `externalAccess` service tokens.

Deprecate `external-task` hidden execution templates (`executionTemplates`, `TEMPORAL_INTERNAL_EXECUTION_ANNOTATION`, `TEMPORAL_INTERNAL_EXECUTION_TAG`, `TEMPORAL_SCAFFOLDER_ACTIVITY_NAME`, `restrictInternalTemporalTemplates`, and `excludeInternalTemporalTemplatesCondition`) for removal in a future minor release.
