# @kwkevinchan/backstage-plugin-temporal-backend

## 0.6.1

### Patch Changes

- 1d4ff80: `spec.approval.allowSelfApproval: false` on a `TemporalWorkflow` entity makes
  the backend refuse the approve Signal or Update from the user who started the
  run. The default is `true`. It needs
  `temporal.searchAttributes.initiator`.
- 1d4ff80: **Behavior change:** the approvals pages use the `TemporalWorkflow` entity a run
  records, else the one of its namespace, workflow type and task queue. When more
  than one matches, no decision is offered. The drawer shows the entity, the
  message and its fixed arguments before sending.
- 1d4ff80: Tighten the permission checks of operations. **Behavior change:**

  - An operation on a workflow (signal, update, cancel, terminate, rerun, pause,
    unpause, query and custom actions) now also needs the permission on the entity
    the workflow records in `temporal.searchAttributes.entityRef`, when that is not
    the entity it is opened with.
  - Starting a workflow from an entity now needs the entity to declare both a
    workflow type and a task queue.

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

### Patch Changes

- Updated dependencies [3764b4a]
  - @kwkevinchan/backstage-plugin-temporal-common@0.6.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.6.0

## 0.5.0

### Minor Changes

- ce0ef71: Add `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker` and opt-in `spec.scaffolderExecution: in-process` support for `TemporalTemplate` entities. Embedded `scaffolder:` blocks now run directly inside the Backstage backend process through the `executeScaffolderBlock` Temporal activity with block hash verification, JSON Schema parameter validation, an explicit action allowlist (empty by default), checkpoint heartbeating, and a custom action extension point, without emitting hidden `internal-only` execution templates or requiring static `externalAccess` service tokens.

  Deprecate `external-task` hidden execution templates (`executionTemplates`, `TEMPORAL_INTERNAL_EXECUTION_ANNOTATION`, `TEMPORAL_INTERNAL_EXECUTION_TAG`, `TEMPORAL_SCAFFOLDER_ACTIVITY_NAME`, `restrictInternalTemporalTemplates`, and `excludeInternalTemporalTemplatesCondition`) for removal in a future minor release.

- 5e132e9: Support optional versioned JSON Schema contracts (`spec.contract`) on `TemporalWorkflow` entities (`version` and `operations[]` with `name`, `description`, `inputSchema`, and `outputSchema`), validated by `TemporalWorkflowEntityProcessor` and readable via `getTemporalWorkflowContract`.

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

- f68c0bf: Gate `TemporalTemplate` catalog processing behind `temporal.templates.enabled` (default `false`) and export Permission Policy helpers for locking hidden execution templates:

  - **Behavior change**: `TemporalTemplateEntityProcessor` is now disabled by default until `temporal.templates.enabled: true` is set in `app-config.yaml`. When disabled, encountering a `kind: TemporalTemplate` entity throws an actionable error reminding operators to restrict hidden execution templates first and emits no entities.
  - **`@kwkevinchan/backstage-plugin-temporal-backend/alpha`**: export `restrictInternalTemporalTemplates(request, user)` and `excludeInternalTemporalTemplatesCondition` to hide `temporal.io/internal-execution-template: 'true'` templates from signed-in human users (service principals bypass `PermissionPolicy` via `ServerPermissionClient`; unauthenticated `!user` calls are left untouched).

### Patch Changes

- 32f92bb: Support browser-side Codec Server decoding for `MarkerRecorded` event `details` maps (local activities and side effects):

  - `temporal-backend`: extract `markerRecordedEventAttributes.details.<name>.payloads` under `details.<name>` in `GET .../events/:eventId/payloads`.
  - `temporal`: decode map-shaped marker `input` payloads key-by-key in `useDecodedPayload` and merge decoded payloads back into their original keys.

- Updated dependencies [0af92e8]
- Updated dependencies [a591323]
- Updated dependencies [a55edc0]
  - @kwkevinchan/backstage-plugin-temporal-common@0.2.0
  - @kwkevinchan/backstage-plugin-temporal-node@0.2.0

## 0.1.0

### Minor Changes

- First release of the backend plugin.
  `backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'))`
  installs the plugin, the default factory of its access service and the
  catalog module with the `TemporalWorkflow` kind; the named exports
  `temporalPlugin` and `catalogModuleTemporalWorkflowKind` (and
  `temporalAccessServiceFactory` in `./alpha`) add them one by one.

  - Routes under `/api/temporal` for the workflows of an entity and of the
    Temporal page: the runs of a workflow ID, the details, event history,
    result, step graph and progress of a run, the Temporal schedules, the
    signals, updates and queries a workflow defines, and the numbers of the
    runs of `TemporalWorkflow` entities (`POST /workflow-types/overview`).
    Every route is checked with the permission framework.
  - The operations that change workflows: start, signal, update, cancel,
    terminate, rerun, optional workflow pause and unpause
    (`temporal.control.pauseEnabled`, Temporal Server 1.30+), custom actions of
    backend modules, and pause, unpause and trigger of schedules, each checked
    with its permission and recorded with the auditor. They are on by default;
    with `temporal.control.enabled: false` their routes do not exist.
    `temporal.control.allowedSignals` and `allowedUpdates` limit the names
    that may be sent. Queries (`temporal.workflow.query`) do not depend on
    `temporal.control.enabled`.
  - Low-cardinality Temporal call and limiter metrics recorded through
    Backstage's `metricsServiceRef` when registered.
  - The `TemporalWorkflow` kind (`temporal.io/v1alpha1`), validated with its
    schema, with the relations of its owner, system and `spec.dependsOn`. A
    backend without the catalog plugin skips it.
  - The `temporal-workflow` permission resource type: `temporal.workflow.list`
    is checked with `authorizeConditional`, and its conditions become a
    Temporal visibility query. Rules: `HAS_WORKFLOW_TYPE`, `HAS_TASK_QUEUE`,
    `IN_NAMESPACE` and `IS_INITIATOR`.
  - Payloads that workers store with Temporal External Storage are shown by
    their location; the backend never reads the bucket.
  - `./alpha` exports `temporalAccessServiceFactory`,
    `temporalHistoryStepsServiceFactory`, `temporalWorkflowPermissionRules`,
    `temporalWorkflowConditions` and
    `createTemporalWorkflowConditionalDecision` for permission policies. The
    shared Temporal client (`temporalServiceRef`), `TemporalPluginClient`,
    `temporalAccessServiceRef`, `temporalHistoryStepsServiceRef`,
    `temporalControlExtensionPoint` and `temporalGraphExtensionPoint` are in
    `@kwkevinchan/backstage-plugin-temporal-node`; shared permissions, API
    types and paths, and annotation constants are in
    `@kwkevinchan/backstage-plugin-temporal-common`.
  - The OpenAPI 3.1 spec of the HTTP API, `src/schema/openapi.yaml`,
    published with the package.
  - Experimental, no compatibility promise: Temporal Event Groups in the step
    graph and `temporalGraphExtensionPoint` for companion modules such as
    `@kwkevinchan/backstage-plugin-temporal-backend-module-llm`.
