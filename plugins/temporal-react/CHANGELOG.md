# @kwkevinchan/backstage-plugin-temporal-react

## 0.6.1

### Patch Changes

- 1d4ff80: **Behavior change:** the approvals pages use the `TemporalWorkflow` entity a run
  records, else the one of its namespace, workflow type and task queue. When more
  than one matches, no decision is offered. The drawer shows the entity, the
  message and its fixed arguments before sending.
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
- Updated dependencies [1d4ff80]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [3764b4a]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [ce0ef71]
- Updated dependencies [5e132e9]
- Updated dependencies [04701e7]
  - @kwkevinchan/backstage-plugin-temporal-common@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [facbd66]
  - @kwkevinchan/backstage-plugin-temporal-common@0.4.0

## 0.3.0

### Minor Changes

- ea8ccb7: Add generic semantic step status overrides (`stepStatus` and `useWorkflowData`) to `TemporalStepExtensionDef` in `@kwkevinchan/backstage-plugin-temporal-react` and apply them across `StepNode`, `StepDrawer`, and the Timeline in `@kwkevinchan/backstage-plugin-temporal`.

  Contribute `temporalApprovalStepExtension` from `@kwkevinchan/backstage-plugin-temporal-module-approvals` so completed `spec.approval.reject` signals/updates render with `danger` tone and `Rejected` status text (and `spec.approval.approve` renders with `success` tone and `Approved` status text) while workflows without `spec.approval` retain their default appearance.

### Patch Changes

- Updated dependencies [564092d]
  - @kwkevinchan/backstage-plugin-temporal-common@0.3.0

## 0.2.1

### Patch Changes

- @kwkevinchan/backstage-plugin-temporal-common@0.2.1

## 0.2.0

### Minor Changes

- 0af92e8: Add browser-side Temporal Codec Server decoding:

  - `temporal-common`: add `RawTemporalPayload`, `WorkflowEventPayloadsResponse`, and optional `raw` base64 payload on the `undecodable` branch of `DecodedPayload`.
  - `temporal-backend`: add `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId/events/:eventId/payloads` (read-only, early-stopping pagination up to 5000 events) and include inline `raw` base64 payloads on undecodable query and update results.
  - `temporal-react`: add `temporalCodecApiRef`, `TemporalCodecApi`, and `TemporalApi.getEventPayloads`.
  - `temporal`: add `temporal.codec.endpoint` and `temporal.codec.includeCredentials` frontend configuration, default `TemporalCodecClient` (`POST <endpoint>/decode` with `X-Namespace`, never sending Backstage tokens), lazy decoding in `StepDrawer` / `PayloadView`, and export `useDecodedPayload` + `CodecDecodeContext` from `@kwkevinchan/backstage-plugin-temporal/ui` for companion modules.

### Patch Changes

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0

## 0.1.0

### Minor Changes

- First release of the web library for the Temporal frontend plugin.
  - `.`: `temporalApiRef`, `TemporalApi`, and the prop and definition types
    for workflow actions, workflow list actions, schedule actions,
    workflow sections, and step extensions (`TemporalStepExtensionDef`,
    `TemporalEventGroupColumn`).
  - `./alpha`: `TemporalWorkflowActionBlueprint`,
    `TemporalWorkflowListActionBlueprint`, `TemporalScheduleActionBlueprint`,
    `TemporalWorkflowSectionBlueprint`, `TemporalStepExtensionBlueprint`,
    `TEMPORAL_WORKFLOW_EXTENSIONS_API_ID`, `lazyComponent`, and the extension
    data refs and workflow extensions API ref used by the frontend plugin.
