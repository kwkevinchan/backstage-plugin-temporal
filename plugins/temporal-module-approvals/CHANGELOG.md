# @kwkevinchan/backstage-plugin-temporal-module-approvals

## 0.6.1

### Patch Changes

- 1d4ff80: **Behavior change:** the automatic redirect after a Scaffolder task, and the
  links of finished tasks on My Requests, only go to same-origin pages under the
  Temporal page (`/temporal`, or `temporal.pagePath`).
- 1d4ff80: **Behavior change:** the approvals pages use the `TemporalWorkflow` entity a run
  records, else the one of its namespace, workflow type and task queue. When more
  than one matches, no decision is offered. The drawer shows the entity, the
  message and its fixed arguments before sending.
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1
  - @kwkevinchan/backstage-plugin-temporal@0.6.1
  - @kwkevinchan/backstage-plugin-temporal-react@0.6.1

## 0.6.0

### Minor Changes

- 3764b4a: What a step waits for, where a run is now and the errors of refused operations
  are shown in Traditional Chinese in an app in `zh-TW`.

  The API has new optional fields for it: `waitingForMessage` on a graph node,
  `currentMessages` and `currentMore` on the graph and the progress of a run, and
  `code` and `params` on 22 errors. The English texts next to them are unchanged.
  The pages show the English text for a code they do not know, or when an older
  backend sends none.

  `temporal-common` exports the types `WorkflowTextMessage` and
  `WorkflowCurrentMessage`. `temporal/ui` exports `currentText`.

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

### Minor Changes

- facbd66: Support multiline `<textarea>` fields in `SchemaArgsField` (via `'ui:widget': 'textarea'`, `'x-multiline': true`, `multiline: true`, or `format: 'textarea' | 'multiline'`) and add single-action reply mode plus optional custom button `label` to `TemporalWorkflowApprovalSpec` / `ApprovalDrawer` (allowing `spec.approval` to omit `reject` for `ask_human`-style workflows while keeping dual-button Approve/Reject flows unchanged).

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0
  - @kwkevinchan/backstage-plugin-temporal@0.4.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.4.0

## 0.3.0

### Minor Changes

- ea8ccb7: Add generic semantic step status overrides (`stepStatus` and `useWorkflowData`) to `TemporalStepExtensionDef` in `@kwkevinchan/backstage-plugin-temporal-react` and apply them across `StepNode`, `StepDrawer`, and the Timeline in `@kwkevinchan/backstage-plugin-temporal`.

  Contribute `temporalApprovalStepExtension` from `@kwkevinchan/backstage-plugin-temporal-module-approvals` so completed `spec.approval.reject` signals/updates render with `danger` tone and `Rejected` status text (and `spec.approval.approve` renders with `success` tone and `Approved` status text) while workflows without `spec.approval` retain their default appearance.

- 9013bad: Add the `/my-requests` personal requests overview page (`TemporalMyRequestsPage` / `temporalMyRequestsPage`) to `@kwkevinchan/backstage-plugin-temporal-module-approvals`. It merges the signed-in user's Scaffolder tasks and Temporal workflow runs, deduplicates `TemporalTemplate` launches into a single row pointing to the workflow detail page, displays status, live stage, and elapsed duration, and includes an Awaiting my approval tab with the approval drawer.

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

### Minor Changes

- a591323: Add explicit approver references (`spec.approval.approvers`, `temporal.searchAttributes.approvers`, `WorkflowStartRequest.approvers`, and `WorkflowSummary.approvers`) for inbox filtering and display on `/temporal-approvals`'s **Awaiting my approval** tab (never using `TemporalWorkflow.spec.owner` as approvers), and automatically inject `ApprovalPending` `true`/`false` Search Attribute upserts around approval `listen` tasks in `transpileTemporalTemplate`.
- 619beac: Add `@kwkevinchan/backstage-plugin-temporal-module-approvals` optional frontend module:

  - Standalone `/temporal-approvals` sidebar page with namespace switcher, All pending / Awaiting my approval / Initiated by me filters, search, and one catalog request plus one list request per distinct approval search attribute (no per-workflow requests). A search attribute that cannot be listed is reported as a warning while the other results still show.
  - Lazy-loaded `ApprovalDrawer` loading `spec.approval.summaryQuery` (or workflow start input), supporting browser-side Temporal Codec Server decoding via `@kwkevinchan/backstage-plugin-temporal/ui`, and submitting Approve/Reject signals or updates with `spec.approval.*.args` merging and `userField` attribution.
  - Lightweight `TemporalPendingApprovalsCard` for Home or entity overview pages.
  - Supports both New Frontend System (`./alpha`) and Legacy Frontend System (`.`).

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [32f92bb]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.0
  - @kwkevinchan/backstage-plugin-temporal@0.2.0

## 0.1.0

Initial package scaffolding.
