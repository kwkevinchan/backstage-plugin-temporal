# @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow

## 0.6.1

### Patch Changes

- 1d4ff80: **Behavior change:** the definition endpoint returns only the error for a file
  that is not a valid definition, without its text, parsed data or tasks. A file
  of an unsupported DSL version no longer shows a graph.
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

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [564092d]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.3.0

## 0.2.1

### Patch Changes

- @kwkevinchan/backstage-plugin-temporal-common@0.2.1
- @kwkevinchan/backstage-plugin-temporal-node@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.2.0

## 0.1.0

### Minor Changes

- First release of the backend module for workflows written in the
  Serverless Workflow DSL and run by Zigflow, a module of
  `@kwkevinchan/backstage-plugin-temporal-backend`. It serves the definition
  file of a `TemporalWorkflow` entity (`spec.definition`) for the Definition
  tab of `@kwkevinchan/backstage-plugin-temporal-module-zigflow`:
  `GET /api/temporal/entities/:kind/:namespace/:name/definition`, with the
  `temporal.workflow.read` permission on the entity. The file is read with
  the URL reader of the configured integrations, within the limits of
  `temporal.definitions` (size, cache, concurrent reads and reads per
  minute), with definition-read metrics recorded through `metricsServiceRef`
  when registered. A relative `spec.definition.target` stays in the repository
  of the entity file (rejecting decoded paths that contain `?` or `#`); an
  absolute URL needs a `temporal.definitions.allow` entry.
