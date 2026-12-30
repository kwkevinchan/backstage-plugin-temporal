# @kwkevinchan/backstage-plugin-scaffolder-module-temporal

## 0.6.1

### Patch Changes

- 1d4ff80: **Behavior change:** the automatic redirect after a Scaffolder task, and the
  links of finished tasks on My Requests, only go to same-origin pages under the
  Temporal page (`/temporal`, or `temporal.pagePath`).
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1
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
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [564092d]
- Updated dependencies [ea8ccb7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.3.0

## 0.2.1

### Patch Changes

- @kwkevinchan/backstage-plugin-temporal-common@0.2.1
- @kwkevinchan/backstage-plugin-temporal-react@0.2.1

## 0.2.0

### Minor Changes

- 7753d0d: Add zero-config automatic redirect to Temporal workflow runs when a Scaffolder task completes with `temporalWorkflowUrl`:

  - New Frontend System (`./alpha`): overrides `sub-page:scaffolder/tasks` with a transparent observer wrapper that preserves the original tasks page and all other template output extensions, redirecting with `replace: true` upon task completion.
  - Legacy Frontend System (`.`): exports `TemporalTemplateOutputs` for `EXPERIMENTAL_TemplateOutputsComponent`, redirecting on same-origin `temporalWorkflowUrl` and falling back to `DefaultTemplateOutputs` for all other tasks.

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.0

## 0.1.0

### Minor Changes

- First release of the Scaffolder frontend module, with the
  `TemporalWorkflowPicker` form field: it lists workflows by entity, type,
  status and a Bool search attribute, with the permissions of the user
  filling in the form. It needs `@kwkevinchan/backstage-plugin-temporal`.
  The package root exports `TemporalWorkflowPickerFieldExtension` for the
  legacy frontend system; the new frontend system uses `./alpha`.
