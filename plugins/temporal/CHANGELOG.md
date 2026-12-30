# @kwkevinchan/backstage-plugin-temporal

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

### Minor Changes

- facbd66: Support multiline `<textarea>` fields in `SchemaArgsField` (via `'ui:widget': 'textarea'`, `'x-multiline': true`, `multiline: true`, or `format: 'textarea' | 'multiline'`) and add single-action reply mode plus optional custom button `label` to `TemporalWorkflowApprovalSpec` / `ApprovalDrawer` (allowing `spec.approval` to omit `reject` for `ask_human`-style workflows while keeping dual-button Approve/Reject flows unchanged).

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.4.0

## 0.3.0

### Minor Changes

- ea8ccb7: Add generic semantic step status overrides (`stepStatus` and `useWorkflowData`) to `TemporalStepExtensionDef` in `@kwkevinchan/backstage-plugin-temporal-react` and apply them across `StepNode`, `StepDrawer`, and the Timeline in `@kwkevinchan/backstage-plugin-temporal`.

  Contribute `temporalApprovalStepExtension` from `@kwkevinchan/backstage-plugin-temporal-module-approvals` so completed `spec.approval.reject` signals/updates render with `danger` tone and `Rejected` status text (and `spec.approval.approve` renders with `success` tone and `Approved` status text) while workflows without `spec.approval` retain their default appearance.

### Patch Changes

- Updated dependencies [564092d]
- Updated dependencies [ea8ccb7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.3.0

## 0.2.1

### Patch Changes

- Add npm and License badges, break up dense package README paragraphs into scannable lists, and declare `"engines": { "node": ">=22" }` across all 13 published packages.
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.1
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.1

## 0.2.0

### Minor Changes

- 0af92e8: Add browser-side Temporal Codec Server decoding:

  - `temporal-common`: add `RawTemporalPayload`, `WorkflowEventPayloadsResponse`, and optional `raw` base64 payload on the `undecodable` branch of `DecodedPayload`.
  - `temporal-backend`: add `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId/events/:eventId/payloads` (read-only, early-stopping pagination up to 5000 events) and include inline `raw` base64 payloads on undecodable query and update results.
  - `temporal-react`: add `temporalCodecApiRef`, `TemporalCodecApi`, and `TemporalApi.getEventPayloads`.
  - `temporal`: add `temporal.codec.endpoint` and `temporal.codec.includeCredentials` frontend configuration, default `TemporalCodecClient` (`POST <endpoint>/decode` with `X-Namespace`, never sending Backstage tokens), lazy decoding in `StepDrawer` / `PayloadView`, and export `useDecodedPayload` + `CodecDecodeContext` from `@kwkevinchan/backstage-plugin-temporal/ui` for companion modules.

### Patch Changes

- 32f92bb: Support browser-side Codec Server decoding for `MarkerRecorded` event `details` maps (local activities and side effects):

  - `temporal-backend`: extract `markerRecordedEventAttributes.details.<name>.payloads` under `details.<name>` in `GET .../events/:eventId/payloads`.
  - `temporal`: decode map-shaped marker `input` payloads key-by-key in `useDecodedPayload` and merge decoded payloads back into their original keys.

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-react@0.2.0

## 0.1.0

### Minor Changes

- First release of the frontend plugin, for the legacy frontend system
  (`.`) and the new one (`./alpha`). It needs the backend plugin
  `@kwkevinchan/backstage-plugin-temporal-backend`; without it the pages say
  that the backend does not serve the Temporal plugin and name that package.

  - A **Temporal** entity tab with the workflows of an entity (annotations,
    the `TemporalWorkflow` kind and `spec.dependsOn`), a **Temporal** page
    (`/temporal`) with the **Workflows** and **Executions** tabs, and cards
    for `TemporalWorkflow` entities: summary and related workflows. The tab
    of a `TemporalWorkflow` entity shows the numbers of its recent runs.
  - Workflow details around a step graph (React Flow with the dagre layout and
    chain/arrow safety caps with automatic fallback to the Steps tab), with a
    panel for the selected step and tabs for the steps, a timeline, the events
    and the details. The tab and the selected step are in the URL.
  - The operations that change workflows: Signal, Update, Pause, Unpause,
    Cancel, Terminate and Rerun on the details page, Start workflow above the
    workflow lists, and Pause or Resume and Run now on schedules, with buttons
    for custom backend actions. Signals, updates and queries described in
    `spec.messages` with an `inputSchema` get a form. The buttons show
    nothing when `temporal.control.enabled` is false.
  - Extension points for other plugins and app modules:
    `TemporalControlActionBlueprint` (`./alpha`), the `workflowActions`,
    `workflowListActions`, `scheduleActions`, `workflowSections` and
    `stepExtensions` props and `createTemporalControlActionDef()` for the
    legacy system. `temporalApiRef`, the extension types, and the workflow,
    schedule and step blueprints are in
    `@kwkevinchan/backstage-plugin-temporal-react`; shared permissions, API
    types and annotation constants are in
    `@kwkevinchan/backstage-plugin-temporal-common`; `./ui` (alpha) has the
    building blocks of the pages for the companion packages of this plugin.
  - Experimental, no compatibility promise: Temporal Event Groups (group frames
    in the graph and the **Event Groups** tab) and step extensions for
    companion modules such as `@kwkevinchan/backstage-plugin-temporal-module-llm`.
