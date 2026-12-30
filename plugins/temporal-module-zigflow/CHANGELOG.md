# @kwkevinchan/backstage-plugin-temporal-module-zigflow

## 0.6.1

### Patch Changes

- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1
  - @kwkevinchan/backstage-plugin-temporal@0.6.1
  - @kwkevinchan/backstage-plugin-temporal-react@0.6.1

## 0.6.0

### Minor Changes

- 4689226: The frontend is available in Traditional Chinese. An app that offers the
  language `zh-TW` shows the descriptions, empty states, errors and confirmation
  questions of the plugins in it, with nothing to register. Buttons, table
  headers, status values and Temporal terms stay in English. An app without the
  language looks the same as before.

  Each package exports its translation ref from `/alpha`, so that an app can
  change the texts or add another language: `temporalTranslationRef`,
  `temporalApprovalsTranslationRef`, `temporalLlmTranslationRef`,
  `temporalZigflowTranslationRef` and `scaffolderTemporalTranslationRef`.

  **BREAKING ALPHA** (`@kwkevinchan/backstage-plugin-temporal/ui`): `deadlineText`
  and `stepSubtitle` take the translation function of `temporalTranslationRef` as
  their first argument. `/ui` also exports `temporalTranslationRef` and the type
  `TemporalTranslate`.

### Patch Changes

- Updated dependencies [3764b4a]
- Updated dependencies [4689226]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0
  - @kwkevinchan/backstage-plugin-temporal@0.6.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.6.0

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
