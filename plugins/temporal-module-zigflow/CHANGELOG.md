# @kwkevinchan/backstage-plugin-temporal-module-zigflow

## 0.5.0

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0
  - @kwkevinchan/backstage-plugin-temporal@0.5.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0
  - @kwkevinchan/backstage-plugin-temporal@0.4.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [564092d]
- Updated dependencies [ea8ccb7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.3.0
  - @kwkevinchan/backstage-plugin-temporal@0.3.0

## 0.2.1

### Patch Changes

- Updated dependencies
  - @kwkevinchan/backstage-plugin-temporal@0.2.1
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.1
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [32f92bb]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.0
  - @kwkevinchan/backstage-plugin-temporal@0.2.0

## 0.1.0

### Minor Changes

- First release of the Definition tab for workflows written in the
  Serverless Workflow DSL and run by Zigflow, a module of
  `@kwkevinchan/backstage-plugin-temporal`. On `TemporalWorkflow` entities
  with `spec.definition` it shows the YAML next to its graph, selecting each
  other, with a run of the workflow on top. It reads the file through the
  backend module `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`;
  without it the tab says that the backend serves no workflow definitions.
  The package root exports `EntityTemporalDefinitionContent` for the legacy
  frontend system; the new frontend system uses `./alpha`.
