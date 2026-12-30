# @kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker

## 0.6.1

### Patch Changes

- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1
  - @kwkevinchan/backstage-plugin-temporal-node@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [3764b4a]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.6.0

## 0.5.0

### Minor Changes

- ce0ef71: Add `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker` and opt-in `spec.scaffolderExecution: in-process` support for `TemporalTemplate` entities. Embedded `scaffolder:` blocks now run directly inside the Backstage backend process through the `executeScaffolderBlock` Temporal activity with block hash verification, JSON Schema parameter validation, an explicit action allowlist (empty by default), checkpoint heartbeating, and a custom action extension point, without emitting hidden `internal-only` execution templates or requiring static `externalAccess` service tokens.

  Deprecate `external-task` hidden execution templates (`executionTemplates`, `TEMPORAL_INTERNAL_EXECUTION_ANNOTATION`, `TEMPORAL_INTERNAL_EXECUTION_TAG`, `TEMPORAL_SCAFFOLDER_ACTIVITY_NAME`, `restrictInternalTemporalTemplates`, and `excludeInternalTemporalTemplatesCondition`) for removal in a future minor release.

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.5.0
