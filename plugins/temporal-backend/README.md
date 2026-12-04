# @kwkevinchan/backstage-plugin-temporal-backend

Unofficial Backstage backend plugin for [Temporal](https://temporal.io).

## Purpose

The core of the plugin, for the Backstage backend:

- an API under `/api/temporal` that reads workflows, their history, graph,
  schedules and large payloads, and operates them (start, signal, update,
  query, cancel, terminate, rerun, pause and unpause, custom actions, and
  pause, resume and run now on schedules), each checked with the permission
  framework and the
  operations recorded with the auditor.
- the `TemporalWorkflow` catalog kind (and optional `TemporalTemplate` processing when `temporal.templates.enabled: true`).
- for other backend code: the shared Temporal client, the extension points
  for modules, and the permissions and types.

The frontend plugin
[`@kwkevinchan/backstage-plugin-temporal`](https://github.com/kwkevinchan/backstage-plugin-temporal/tree/main/plugins/temporal)
uses the API and does not work without this package. This package works
without the frontend.

> **Security.** The operations that change workflows are on by default.
> Without a permission policy (the allow-all policy), every signed-in user
> may start, cancel and terminate workflows. `temporal.control.allowedSignals`
> and `allowedUpdates` only limit the names of signals and updates; they do
> not stop cancel or terminate. Restrict the operations with a permission
> policy, or turn them off:
>
> ```yaml
> temporal:
>   control:
>     enabled: false
> ```
>
> See [Permissions](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/reference/permissions.md#permissions)
> and [Workflow controls](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/reference/permissions.md#workflow-controls).

## Installation

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend
```

```ts
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
```

It needs the catalog and the permission framework, and
`temporal.connection` in the app config. Allow the kind in the catalog
rules to use `TemporalWorkflow` entities. Before setting
`temporal.templates.enabled: true` for hybrid `TemporalTemplate` entities,
restrict hidden `internal-only` execution templates in your Permission Policy
with `restrictInternalTemporalTemplates` (see
[Locking internal execution templates](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/reference/permissions.md#locking-internal-execution-templates)).
In a backend without the catalog
plugin the catalog module is skipped. Payloads that workers store in S3
with Temporal External Storage are shown by their location (`s3://bucket/key`
and the SHA-256). The backend never reads the bucket, so it needs no
credentials for it. See the [repository README](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/README.md) for the configuration and the
permission policy.

The backend reads the External Storage references in the history with its
own code. It does not depend on the experimental driver packages of the
Temporal SDK.

## Exports

| Entry point | Exports                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`         | Default: a feature loader with the plugin, the default factories of its access and history steps services, and the catalog module. Named: `temporalPlugin`, `catalogModuleTemporalWorkflowKind`, to add them one by one; `temporalPlugin` needs `temporalAccessServiceFactory` and `temporalHistoryStepsServiceFactory` (`./alpha`), or factories of your own for `temporalAccessServiceRef` and `temporalHistoryStepsServiceRef`, next to it. |
| `./alpha`   | `temporalAccessServiceFactory`, `temporalHistoryStepsServiceFactory`, `temporalWorkflowPermissionRules`, `temporalWorkflowConditions`, `createTemporalWorkflowConditionalDecision`, `restrictInternalTemporalTemplates`, and `excludeInternalTemporalTemplatesCondition` for permission policies.                                                                                                                                              |

For backend modules and other backend code:

- [`@kwkevinchan/backstage-plugin-temporal-node`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-node/README.md):
  `temporalServiceRef`, `DefaultTemporalService`, `readTemporalServiceOptions`,
  `TemporalPluginClient` (`.`), and `temporalAccessServiceRef`,
  `temporalHistoryStepsServiceRef`, `temporalControlExtensionPoint`,
  `temporalGraphExtensionPoint`, `temporalWorkflowPermissionResourceRef`,
  `inCondition`, `quote` (`./alpha`).
- [`@kwkevinchan/backstage-plugin-temporal-common`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-common/README.md):
  the permissions, annotation constants, `TemporalWorkflow` kind helpers,
  `TemporalTemplate` transpiler, and HTTP API types and paths.

`./alpha` does not load the plugin itself. See
[Extending](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md)
in the repository README for examples.

## API

| Method | Path                                                                | Permission                                    |
| ------ | ------------------------------------------------------------------- | --------------------------------------------- |
| GET    | `/workflows`                                                        | `temporal.workflow.list`                      |
| GET    | `/entities/:kind/:namespace/:name/workflows`                        | `temporal.workflow.read`                      |
| GET    | `/schedules`                                                        | `temporal.workflow.list` (without conditions) |
| GET    | `/entities/:kind/:namespace/:name/schedules`                        | `temporal.workflow.read`                      |
| POST   | `/workflow-types/overview`                                          | `temporal.workflow.read` on each entity       |
| GET    | `/namespaces/:namespace/workflows/:workflowId`                      | `temporal.workflow.read` or list              |
| GET    | `/namespaces/:namespace/workflows/:workflowId/runs/:runId`          | `temporal.workflow.read`                      |
| GET    | `/namespaces/:namespace/workflows/:workflowId/runs/:runId/history`  | `temporal.workflow.read`                      |
| GET    | `.../workflows/:workflowId/runs/:runId/events/:eventId/payloads`    | `temporal.workflow.read`                      |
| GET    | `/namespaces/:namespace/workflows/:workflowId/runs/:runId/result`   | `temporal.workflow.read`                      |
| GET    | `/namespaces/:namespace/workflows/:workflowId/runs/:runId/graph`    | `temporal.workflow.read`                      |
| GET    | `/namespaces/:namespace/workflows/:workflowId/runs/:runId/progress` | `temporal.workflow.read`                      |
| GET    | `.../workflows/:workflowId/runs/:runId/message-definitions`         | `temporal.workflow.read`                      |
| POST   | `.../workflows/:workflowId/runs/:runId/query`                       | `temporal.workflow.query` + read              |

Optional backend modules add routes under `/api/temporal`:
[`@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend-module-zigflow/README.md)
adds `GET .../definition`, and
[`@kwkevinchan/backstage-plugin-temporal-backend-module-llm`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend-module-llm/README.md)
adds `GET .../llm-calls/:eventId` (experimental) and graph enrichment for model
and tool calls.

The routes that change workflows, unless `temporal.control.enabled` is
false:

| Method | Path                                                      | Permission                                                                    |
| ------ | --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| POST   | `/entities/:kind/:namespace/:name/workflows`              | `temporal.workflow.start`                                                     |
| POST   | `/workflows`                                              | `temporal.workflow.start` + list                                              |
| POST   | `.../workflows/:workflowId/runs/:runId/signal`            | `temporal.workflow.signal`                                                    |
| POST   | `.../workflows/:workflowId/runs/:runId/update`            | `temporal.workflow.update`                                                    |
| POST   | `.../workflows/:workflowId/runs/:runId/cancel`            | `temporal.workflow.cancel`                                                    |
| POST   | `.../workflows/:workflowId/runs/:runId/terminate`         | `temporal.workflow.terminate`                                                 |
| POST   | `.../workflows/:workflowId/runs/:runId/pause`             | `temporal.workflow.pause` (only when `temporal.control.pauseEnabled` is true) |
| POST   | `.../workflows/:workflowId/runs/:runId/unpause`           | `temporal.workflow.pause` (only when `temporal.control.pauseEnabled` is true) |
| POST   | `.../workflows/:workflowId/runs/:runId/rerun`             | `temporal.workflow.rerun`                                                     |
| POST   | `.../workflows/:workflowId/runs/:runId/actions/:actionId` | the action's permission                                                       |
| POST   | `/namespaces/:namespace/schedules/:scheduleId/pause`      | `temporal.workflow.start` (+ list without `entityRef`)                        |
| POST   | `/namespaces/:namespace/schedules/:scheduleId/unpause`    | `temporal.workflow.start` (+ list without `entityRef`)                        |
| POST   | `/namespaces/:namespace/schedules/:scheduleId/trigger`    | `temporal.workflow.start` (+ list without `entityRef`)                        |

`GET /namespaces/:namespace/workflows/:workflowId` lists the runs of one
workflow ID (a `WorkflowListResponse`, with `pageSize` and `pageToken`). Every
other route of one workflow names its run. With `entityRef`, the list needs
`temporal.workflow.read` on the entity and has only the runs that are the
entity's workflows. The entity must be in the namespace of the path (404
otherwise). Child workflows of the entity's workflows are not listed. Without
`entityRef`, it needs `temporal.workflow.list`, whose conditions apply to every
run. Runs that continued as new are listed. The order is the one Temporal's
visibility store returns (with SQL visibility, the running run first, then the
last closed), and runs past the retention period of the namespace are not
listed. A workflow ID with a quote, a backslash or a control character cannot
be listed (400): open its run by run ID.

Query parameters:

- `status`, `pageSize`, `pageToken`, and `allRuns` on list routes. Without
  `allRuns=true` or a `status`, runs that continued as new are left out, so a
  workflow that keeps continuing as new is listed once.
- `namespace`, `workflowType`, and `workflowIdPrefix` (start of the workflow
  ID) on `/workflows`.
- `searchAttribute` on both lists (a Bool search attribute that must be true).
- `pageSize` and `pageToken` on history routes.
- `entityRef` on every route under `.../workflows/:workflowId/runs/:runId`
  and on the schedule operations.

On a workflow route, `entityRef` names the entity the permission is checked on,
and the workflow must belong to it (404 otherwise). Without it,
`temporal.workflow.list` allows the workflows it covers. When it does not, the
entity comes from the `searchAttributes.entityRef` search attribute.

The routes that change one workflow (signal, update, cancel, terminate,
rerun, custom actions) and query first load the workflow with the read
checks above (`temporal.workflow.read` on the entity, or
`temporal.workflow.list` without `entityRef`), then check their own
permission on the workflow's entity: a caller with `temporal.workflow.signal`
but without read access is refused. Without `entityRef`, a workflow the
caller may not open gets the same 404 as a workflow that does not exist,
unless the list permission allows every workflow. A caller that no
permission could allow gets 403.

Bodies are JSON:

- `{ name, args }` for signal, update, and query. `args` is the list of
  arguments. An update also takes an optional `updateId`, and the same ID sent
  again does not run the update a second time.
- `{ reason }` for terminate.
- `{ workflowId? }` for rerun.
- `{ workflowType?, taskQueue?, args?, workflowId? }` for start (plus
  `namespace` on `/workflows`).

Update, query, and actions answer `{ result }`. Start and rerun answer the new
`{ namespace, workflowId, runId }`.

Error and chain behavior:

- Signal answers 409 when the opened run is not running. For a run that
  continued as new, the error body has the run it continued as in
  `error.continuedAsNewRunId`.
- Update, cancel, and terminate target the execution chain
  (`firstExecutionRunId` without `runId`, with permissions still checked on the
  opened run assuming the chain shares an entity). When the Temporal server does
  not report the chain ID, they act on the opened run only.
- Update and terminate answer 409 when the chain has ended or the workflow ID
  belongs to another chain.
- Cancel answers 202 when the chain has ended, because Temporal does nothing
  for it.
- Rerun answers 409 when the run is still running.
- Start and rerun answer 409 when the workflow ID is taken.
- Schedule operations answer 409 when Temporal refuses the operation in the
  current state of the schedule.
- Custom actions answer 409 when the action does not apply to the workflow.

The routes that change workflows (signal, update, cancel, terminate, rerun,
start, custom actions, and the schedule operations) do not exist when
`temporal.control.enabled` is false: they answer 404 without a body, like the
definition route without the Zigflow backend module. Errors of the routes that
exist have the JSON error body of the Backstage backend. Query and
`GET .../message-definitions` (the signals, updates, and queries a running
workflow defines) are always served: a query needs `temporal.workflow.query`,
and the message definition list needs only the read permission. The schedule
operations take `?entityRef=` (the schedule must start one of the entity's
workflow types) or, without it, need the permission without conditions. Pause
and unpause take an optional body `{ "note": "..." }`.

### OpenAPI spec

[`src/schema/openapi.yaml`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend/src/schema/openapi.yaml),
published with the package, describes this API in OpenAPI 3.1: the
parameters, bodies and responses of every route and the error body. The
paths are relative to `/api/temporal`. Extension fields list the permissions a
route checks (`x-temporal-permissions`), the routes that
`temporal.control.enabled: false` removes (`x-temporal-control`), the
experimental routes (`x-temporal-experimental`), and the definition route of
the Zigflow backend module (`x-temporal-module`). Experimental routes and fields
can change before the first stable release. The tests of the routes
check their requests and responses against it.

To show it in the catalog, register an `API` entity that reads the file of
the version you run. Replace `main` with the commit SHA of that release, not
its tag: the tags (`@kwkevinchan/backstage-plugin-temporal-backend@<version>`)
contain slashes, and the GitHub URL reader takes the first segment after
`blob/` as the ref.

```yaml
apiVersion: backstage.io/v1alpha1
kind: API
metadata:
  name: temporal-backend
  title: Temporal backend API
spec:
  type: openapi
  lifecycle: experimental
  owner: group:default/team-a
  definition:
    $text: https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend/src/schema/openapi.yaml
```

This shows the file as it is in the package, with relative paths and the
operations that `temporal.control.enabled: false` removes.
