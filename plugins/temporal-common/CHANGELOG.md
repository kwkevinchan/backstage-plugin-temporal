# @kwkevinchan/backstage-plugin-temporal-common

## 0.6.1

### Patch Changes

- 1d4ff80: **Behavior change:** the automatic redirect after a Scaffolder task, and the
  links of finished tasks on My Requests, only go to same-origin pages under the
  Temporal page (`/temporal`, or `temporal.pagePath`).
- 1d4ff80: `spec.approval.allowSelfApproval: false` on a `TemporalWorkflow` entity makes
  the backend refuse the approve Signal or Update from the user who started the
  run. The default is `true`. It needs
  `temporal.searchAttributes.initiator`.
- 1d4ff80: **Behavior change:** the approvals pages use the `TemporalWorkflow` entity a run
  records, else the one of its namespace, workflow type and task queue. When more
  than one matches, no decision is offered. The drawer shows the entity, the
  message and its fixed arguments before sending.
- 1d4ff80: **Behavior change:** the definition endpoint returns only the error for a file
  that is not a valid definition, without its text, parsed data or tasks. A file
  of an unsupported DSL version no longer shows a graph.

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

## 0.5.0

### Minor Changes

- ce0ef71: Add `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker` and opt-in `spec.scaffolderExecution: in-process` support for `TemporalTemplate` entities. Embedded `scaffolder:` blocks now run directly inside the Backstage backend process through the `executeScaffolderBlock` Temporal activity with block hash verification, JSON Schema parameter validation, an explicit action allowlist (empty by default), checkpoint heartbeating, and a custom action extension point, without emitting hidden `internal-only` execution templates or requiring static `externalAccess` service tokens.

  Deprecate `external-task` hidden execution templates (`executionTemplates`, `TEMPORAL_INTERNAL_EXECUTION_ANNOTATION`, `TEMPORAL_INTERNAL_EXECUTION_TAG`, `TEMPORAL_SCAFFOLDER_ACTIVITY_NAME`, `restrictInternalTemporalTemplates`, and `excludeInternalTemporalTemplatesCondition`) for removal in a future minor release.

- 5e132e9: Support optional versioned JSON Schema contracts (`spec.contract`) on `TemporalWorkflow` entities (`version` and `operations[]` with `name`, `description`, `inputSchema`, and `outputSchema`), validated by `TemporalWorkflowEntityProcessor` and readable via `getTemporalWorkflowContract`.

### Patch Changes

- 04701e7: Emit the default `activityOptions` for `spec.scaffolderExecution: in-process` blocks with duration objects (`startToCloseTimeout: { minutes: 15 }`, `heartbeatTimeout: { seconds: 60 }`) instead of strings, so the transpiled Zigflow workflow passes Zigflow validation.

## 0.4.0

### Minor Changes

- facbd66: Support multiline `<textarea>` fields in `SchemaArgsField` (via `'ui:widget': 'textarea'`, `'x-multiline': true`, `multiline: true`, or `format: 'textarea' | 'multiline'`) and add single-action reply mode plus optional custom button `label` to `TemporalWorkflowApprovalSpec` / `ApprovalDrawer` (allowing `spec.approval` to omit `reject` for `ask_human`-style workflows while keeping dual-button Approve/Reject flows unchanged).

## 0.3.0

### Minor Changes

- 564092d: Automatically notify workflow approvers via `@backstage/plugin-notifications-node` when `temporal:workflow:start` starts a `TemporalWorkflow` entity declaring `spec.approval` and `temporal.approval.notifications.enabled` is `true`:

  - Prefers dynamic `input.approvers` over static `spec.approval.approvers`.
  - Links recipients to `/temporal-approvals` with the workflow title and initiator.
  - Supports per-step and per-workflow opt-out via `notifyApprovers: false` (and `spec.approval.notifyApprovers: false` in `TemporalTemplate` / `TemporalWorkflow`).
  - Best-effort and checkpointed: missing `@backstage/plugin-notifications-backend` logs a warning without failing workflow start.

## 0.2.1

## 0.2.0

### Minor Changes

- 0af92e8: Add browser-side Temporal Codec Server decoding:

  - `temporal-common`: add `RawTemporalPayload`, `WorkflowEventPayloadsResponse`, and optional `raw` base64 payload on the `undecodable` branch of `DecodedPayload`.
  - `temporal-backend`: add `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId/events/:eventId/payloads` (read-only, early-stopping pagination up to 5000 events) and include inline `raw` base64 payloads on undecodable query and update results.
  - `temporal-react`: add `temporalCodecApiRef`, `TemporalCodecApi`, and `TemporalApi.getEventPayloads`.
  - `temporal`: add `temporal.codec.endpoint` and `temporal.codec.includeCredentials` frontend configuration, default `TemporalCodecClient` (`POST <endpoint>/decode` with `X-Namespace`, never sending Backstage tokens), lazy decoding in `StepDrawer` / `PayloadView`, and export `useDecodedPayload` + `CodecDecodeContext` from `@kwkevinchan/backstage-plugin-temporal/ui` for companion modules.

- a591323: Add explicit approver references (`spec.approval.approvers`, `temporal.searchAttributes.approvers`, `WorkflowStartRequest.approvers`, and `WorkflowSummary.approvers`) for inbox filtering and display on `/temporal-approvals`'s **Awaiting my approval** tab (never using `TemporalWorkflow.spec.owner` as approvers), and automatically inject `ApprovalPending` `true`/`false` Search Attribute upserts around approval `listen` tasks in `transpileTemporalTemplate`.
- a55edc0: Add `spec.approval` on `TemporalWorkflow` and hybrid `kind: TemporalTemplate` transpilation:

  - `temporal-common`: add `TemporalWorkflowApprovalSpec`, `TemporalWorkflowApprovalAction`, `DEFAULT_APPROVAL_SEARCH_ATTRIBUTE`, `getTemporalWorkflowApproval`, and the hybrid `TemporalTemplate` transpiler (`transpileTemporalTemplate`, `translateTemplateExpressionsToJq`) that translates unified `${{ ... }}` expressions into CNCF Serverless Workflow 1.0 jq expressions and emits Template 1, hidden `internal-only` Template 2+, `TemporalWorkflow`, and a pure Zigflow workflow document.
  - `temporal-backend`: extend `TemporalWorkflow` catalog JSON schema with optional `spec.approval` and register `TemporalTemplateEntityProcessor` in `catalogModuleTemporalWorkflowKind` (behind `temporal.templates.enabled`, default `false`).

## 0.1.0

### Minor Changes

- First release of the shared library for the Temporal plugin.
  - `.`: permissions (`temporalPermissions`, `temporalWorkflowReadPermission`,
    `temporalWorkflowPausePermission` and the others), HTTP API types
    (including `Paused` status, `WorkflowStatusFilter`, decoded payload shells,
    and path builders), catalog annotation constants, and `TemporalWorkflow`
    entity helpers.
  - `./alpha`: experimental types (Event Groups, graph node/group extension
    helpers, and LLM call types) and internal helpers shared by the packages of
    this plugin.
