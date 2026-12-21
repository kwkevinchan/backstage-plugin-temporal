# Configuration reference

English | [繁體中文](../zh-TW/reference/configuration.md)

All `app-config.yaml` keys, authentication options, External Storage links, `TemporalWorkflow` entities, and catalog annotations. Terminology follows the [Glossary](../glossary.md).

## Configuration

The complete set of keys. Only `temporal.connection.address` is required.
The `definitions` keys belong to the optional Zigflow backend module
([`plugins/temporal-module-zigflow`](../../plugins/temporal-module-zigflow/README.md)),
`actions.allowServiceWrites` belongs to the optional actions registry
backend module
([`plugins/temporal-backend-module-actions`](../../plugins/temporal-backend-module-actions/README.md)),
and `scaffolder.allowServiceWrites` belongs to the optional Scaffolder backend
module
([`plugins/scaffolder-backend-module-temporal`](../../plugins/scaffolder-backend-module-temporal/README.md)).

```yaml
temporal:
  connection:
    # Temporal frontend service, host:port.
    address: temporal-frontend.temporal.svc:7233
    # Namespaces the plugin may read; requests for others are rejected.
    # Default: only defaultNamespace, which is always included.
    namespaces: [default, orders]
    # Namespace of entities without temporal.io/namespace. Default: default.
    defaultNamespace: default
    # Connect with TLS (server certificate checked with the system's CAs),
    # for example to Temporal Cloud. Default: false. No client certificates.
    tls: true
    auth:
      # none (default) or bearer, see Authentication below.
      type: bearer
      token: ${TEMPORAL_TOKEN}
  # Optional: adds "Open in Temporal UI" links.
  webUi:
    baseUrl: https://temporal-ui.example.com
  # Optional: names of custom search attributes registered in Temporal.
  searchAttributes:
    # Keyword attribute with the entity reference, e.g. component:default/orders.
    entityRef: BackstageEntityRef
    # Keyword attribute set to the user who started a workflow from Backstage.
    initiator: BackstageInitiator
    # KeywordList attribute with explicit approver refs (group:... / user:...) for /temporal-approvals.
    approvers: ApprovalGroups
  # Optional: the operations that change workflows (on by default), and the
  # signals and updates that may be sent.
  control:
    enabled: true
    allowedSignals: [addNote, close]
    allowedUpdates: [setPriority]
    # Pause and Unpause. Default: false. Needs Temporal Server 1.30+ with
    # frontend.WorkflowPauseEnabled. A paused run is still shown when this
    # is false.
    pauseEnabled: false
  # Optional: a link to a payload in Temporal External Storage, see Large payloads.
  externalStorage:
    objectUrl: https://console.example.com/s3/{bucket}?prefix={key}
  # Optional (frontend): browser-side Temporal Codec Server for encrypted payloads.
  codec:
    endpoint: https://codec.example.com
    # Default: true (sends cookies; requires Access-Control-Allow-Credentials: true
    # and an explicit Access-Control-Allow-Origin, not *).
    includeCredentials: true
  # Optional: per-namespace visibility call rate for POST /workflow-types/overview.
  overview:
    maxVisibilityCallsPerSecond: 5
  # Optional (Zigflow backend module): limits of the Definition tab.
  definitions:
    maxBytes: 1048576
    cacheTtlSeconds: 30
    cacheMaxEntries: 100
    maxConcurrentReads: 4
    maxReadsPerMinute: 120
    readFileLocations: false
    # allow:
    #   - host: raw.githubusercontent.com
    #     paths:
    #       - /my-org/my-workflows/
  # Optional (actions registry backend module): allow service principals to
  # invoke write actions (start, signal, update). Defaults to false.
  actions:
    allowServiceWrites: false
    # Optional: let get-workflow return a bounded text summary and artifact links
    # of a completed run, for these workflow types only. Defaults to none, so
    # no result is read.
    # resultSummary:
    #   workflowTypes: [incidentInvestigation]
  # Optional (Scaffolder backend module): allow non-user service principals to
  # invoke write actions (start, signal, update). Defaults to false.
  scaffolder:
    allowServiceWrites: false
  # Optional (catalog module): enable hybrid kind: TemporalTemplate processing.
  # Defaults to false. Prefer spec.scaffolderExecution: in-process with
  # scaffolderWorker below; for deprecated external-task templates, restrict
  # internal execution templates in your Permission Policy before enabling.
  templates:
    enabled: false
  # Optional (scaffolder-worker backend module): in-process Temporal activity
  # worker for TemporalTemplate entities opting into scaffolderExecution: in-process.
  scaffolderWorker:
    enabled: false
    taskQueue: backstage-scaffolder-worker
    namespace: default
    allowedActions: []
    maxConcurrentActivityTaskExecutions: 4
    heartbeatIntervalMs: 15000
    shutdownGraceTimeMs: 30000
  # Optional: where the app mounts the Temporal page, for the links to runs
  # that the Scaffolder and actions registry modules return. Default: /temporal.
  pagePath: /temporal
```

| Key                                                    | Default                       | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `connection.address`                                   | (required)                    | Temporal frontend service, `host:port`.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `connection.namespaces`                                | `[defaultNamespace]`          | Backend and frontend: namespaces the plugin may read (and that `/temporal-approvals` offers in its namespace selector); `connection.defaultNamespace` is always included.                                                                                                                                                                                                                                                                        |
| `connection.defaultNamespace`                          | `default`                     | Namespace of entities without `temporal.io/namespace` or `spec.namespace`.                                                                                                                                                                                                                                                                                                                                                                       |
| `connection.tls`                                       | `false`                       | Connect with TLS, the server certificate checked with the system's CAs (for example Temporal Cloud). Client certificates (mTLS) are not supported; see [Authentication](#authentication).                                                                                                                                                                                                                                                        |
| `connection.auth.type`                                 | `none`                        | `none`, or `bearer` to send `Authorization: Bearer <token>`.                                                                                                                                                                                                                                                                                                                                                                                     |
| `connection.auth.token`                                |                               | Token for `bearer`. A secret: read it from an environment variable.                                                                                                                                                                                                                                                                                                                                                                              |
| `webUi.baseUrl`                                        |                               | Temporal Web UI (`http:` or `https:` only); adds "Open in Temporal UI" links.                                                                                                                                                                                                                                                                                                                                                                    |
| `searchAttributes.entityRef`                           |                               | Keyword search attribute with the entity reference of a workflow.                                                                                                                                                                                                                                                                                                                                                                                |
| `searchAttributes.initiator`                           |                               | Keyword search attribute set to the user who started or reran a workflow from Backstage.                                                                                                                                                                                                                                                                                                                                                         |
| `searchAttributes.approvers`                           |                               | KeywordList search attribute set to the explicit Backstage approver references (`group:...` or `user:...`) passed when starting a workflow; exposed on `WorkflowSummary.approvers` for the **Awaiting my approval** filter in `/temporal-approvals`.                                                                                                                                                                                             |
| `control.enabled`                                      | `true`                        | Serve the routes that change workflows and show their buttons. When false, those routes do not exist (404) and custom actions are ignored; see [Workflow controls](permissions.md#workflow-controls).                                                                                                                                                                                                                                            |
| `control.pauseEnabled`                                 | `false`                       | Serve `POST .../pause` and `POST .../unpause` and show Pause and Unpause. Needs `control.enabled` not false, Temporal Server 1.30 or newer, and the server dynamic config `frontend.WorkflowPauseEnabled`. Recognizing a paused workflow and treating it as still open does not depend on this key.                                                                                                                                              |
| `control.allowedSignals`                               | (all)                         | Signal names that may be sent.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `control.allowedUpdates`                               | (all)                         | Update names that may be sent.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `externalStorage.objectUrl`                            |                               | Template of the link to a stored payload; `{bucket}` and `{key}` are replaced with the URL-encoded values. Only `https:` templates with a fixed trusted domain (at least two fixed domain labels after `{bucket}`/`{key}`) are used; templates using `{bucket}` as the host warn once in the console and produce no link. See [Large payloads](#large-payloads-external-storage).                                                                |
| `codec.endpoint`                                       |                               | Frontend: base URL of your Temporal Codec Server (`http:` or `https:` only). When set, the browser lazily calls `POST <endpoint>/decode` to decrypt step inputs/outputs and query/update results. See [Payload decoding (Codec Server)](#payload-decoding-codec-server).                                                                                                                                                                         |
| `codec.includeCredentials`                             | `true`                        | Frontend: whether browser requests to the Codec Server include credentials (`credentials: 'include'`). When `true`, the Codec Server must return `Access-Control-Allow-Credentials: true` and an explicit `Access-Control-Allow-Origin` (not `*`).                                                                                                                                                                                               |
| `overview.maxVisibilityCallsPerSecond`                 | `5`                           | Maximum visibility calls per second that `POST /api/temporal/workflow-types/overview` starts in each namespace, per backend process (with at most 4 in flight). Rows whose calls wait longer than 15 seconds show `Temporal did not answer in time`, as described for the Workflows tab.                                                                                                                                                         |
| `definitions.allow`                                    | `[]`                          | Zigflow module: hosts (`host`, supporting leading `*.` wildcard and `:port` or `:start-end` range) and `paths` prefixes allowed for absolute `http(s)` definition URLs. `paths` must be set on hosts backed by a Backstage integration (otherwise startup logs a warning).                                                                                                                                                                       |
| `definitions.maxBytes`                                 | `1048576`                     | Zigflow module: largest definition file read, in bytes (at most 8 MiB).                                                                                                                                                                                                                                                                                                                                                                          |
| `definitions.cacheTtlSeconds`                          | `30`                          | Zigflow module: how long a definition read from a URL stays in this process's memory, in seconds (`0` turns the cache off, at most 600). Single-instance cache, not shared between backend processes.                                                                                                                                                                                                                                            |
| `definitions.cacheMaxEntries`                          | `100`                         | Zigflow module: most definition files the cache keeps; the least recently used is dropped.                                                                                                                                                                                                                                                                                                                                                       |
| `definitions.maxConcurrentReads`                       | `4`                           | Zigflow module: most URL reads that run at the same time per backend process; the others wait.                                                                                                                                                                                                                                                                                                                                                   |
| `definitions.maxReadsPerMinute`                        | `120`                         | Zigflow module: most URL reads (cache hits not counted) started per minute per backend process; above it the Definition tab shows an error until the minute ends.                                                                                                                                                                                                                                                                                |
| `definitions.readFileLocations`                        | `false`                       | Zigflow module: read definitions next to entities from `file:` locations (development catalogs).                                                                                                                                                                                                                                                                                                                                                 |
| `actions.allowServiceWrites`                           | `false`                       | Actions module: allow service principals (for example static `backend.auth.externalAccess` tokens) to call write actions (`start-workflow`, `signal-workflow`, `update-workflow`). Read actions remain available regardless of this setting.                                                                                                                                                                                                     |
| `actions.defaultWorkflowIdReusePolicy`                 | unset                         | Actions module: default `workflowIdReusePolicy` (`ALLOW_DUPLICATE`, `ALLOW_DUPLICATE_FAILED_ONLY`, or `REJECT_DUPLICATE`) forwarded by `start-workflow` when the caller omits it.                                                                                                                                                                                                                                                                |
| `actions.resultSummary.workflowTypes`                  | none                          | Actions module: workflow types (exact names) whose result `get-workflow` may read when a run has completed, to return a text `summary` (at most 2000 characters) and up to 20 `artifacts` with `http` or `https` links. Nothing else of the result is returned. Without it, no result is read.                                                                                                                                                   |
| `scaffolder.allowServiceWrites`                        | `false`                       | Scaffolder module: allow non-user service principals (for example tasks started with a static `backend.auth.externalAccess` token) to run write actions (`temporal:workflow:start`, `temporal:workflow:signal`, `temporal:workflow:update`). `temporal:workflow:wait` accepts any initiator regardless of this setting.                                                                                                                          |
| `approval.notifications.enabled`                       | `false`                       | Scaffolder module: send a Backstage notification via `@backstage/plugin-notifications-node` to dynamic `input.approvers` (or static `spec.approval.approvers`) when `temporal:workflow:start` starts a `TemporalWorkflow` declaring `spec.approval`. Individual steps or templates can opt out with `notifyApprovers: false`. Best-effort: missing `@backstage/plugin-notifications-backend` logs a warning without failing the start.           |
| `templates.enabled`                                    | `false`                       | Enable hybrid `kind: TemporalTemplate` catalog processing (`TemporalTemplateEntityProcessor`). Disabled by default. Prefer `spec.scaffolderExecution: in-process` (no hidden execution templates); for deprecated `external-task` templates, restrict `temporal.io/internal-execution-template: 'true'` to service principals in your Permission Policy before enabling; see [Permissions](permissions.md#locking-internal-execution-templates). |
| `scaffolderWorker.enabled`                             | `false`                       | Scaffolder worker module: start the in-process Temporal activity worker for `TemporalTemplate` entities opting into `spec.scaffolderExecution: in-process`. Does not connect to Temporal when false.                                                                                                                                                                                                                                             |
| `scaffolderWorker.taskQueue`                           | `backstage-scaffolder-worker` | Scaffolder worker module: Temporal task queue polled for `executeScaffolderBlock` activities.                                                                                                                                                                                                                                                                                                                                                    |
| `scaffolderWorker.namespace`                           | `connection.defaultNamespace` | Scaffolder worker module: single Temporal namespace the worker connects to. Must be included in `connection.namespaces`.                                                                                                                                                                                                                                                                                                                         |
| `scaffolderWorker.allowedActions`                      | `[]`                          | Scaffolder worker module: explicit allowlist of action IDs the worker may run (built-in `fetch:template`, `publish:github`, `catalog:register`, extension-point actions, and Actions Registry actions). Empty by default (all actions rejected).                                                                                                                                                                                                 |
| `scaffolderWorker.maxConcurrentActivityTaskExecutions` | `4`                           | Scaffolder worker module: maximum concurrent `executeScaffolderBlock` activities per Backstage backend process.                                                                                                                                                                                                                                                                                                                                  |
| `scaffolderWorker.heartbeatIntervalMs`                 | `15000`                       | Scaffolder worker module: periodic Temporal heartbeat interval in milliseconds during step execution.                                                                                                                                                                                                                                                                                                                                            |
| `scaffolderWorker.shutdownGraceTimeMs`                 | `30000`                       | Scaffolder worker module: graceful shutdown period in milliseconds to wait for in-flight activities when Backstage stops.                                                                                                                                                                                                                                                                                                                        |
| `pagePath`                                             | `/temporal`                   | Path of the Temporal page in the app, for the links to runs (`workflowUrl`) that the Scaffolder and actions registry modules return. Set it when the app mounts the page elsewhere.                                                                                                                                                                                                                                                              |

All keys are under `temporal`. The frontend reads `connection.defaultNamespace`,
`connection.namespaces`, `webUi`, `control`, `externalStorage.objectUrl` and
`codec`. The token stays in the backend.

### Authentication

With `auth.type: bearer`, every call to Temporal carries
`Authorization: Bearer <token>`:

```yaml
temporal:
  connection:
    address: temporal-frontend.temporal.svc:7233
    auth:
      type: bearer
      token: ${TEMPORAL_TOKEN}
```

The token is a secret (it is never sent to the browser). Read it from an
environment variable or a mounted secret. The plugin passes the token as the
`apiKey` connection option of `@temporalio/client`. The connection uses TLS
only with `tls: true` (server certificate checked with the system's CAs),
for example for an API key of Temporal Cloud. Without it, the token is sent
in clear text, for a Temporal server inside a private network. The config
has no client certificates (mTLS). For them, extend `DefaultTemporalService`
in your own factory of `temporalServiceRef`
([example](../public-interfaces.md#own-temporalserviceref)).

A self-hosted Temporal server checks such tokens when its `global.authorization`
config sets `jwtKeyProvider.keySourceURIs` (the public keys of the token
issuer, as JWKS), `authorizer: default` and `claimMapper: default`. The
default claim mapper reads the permissions claim (`permissionsClaimName`,
by default `permissions`) with values like `default:read`, meaning the read
role on the `default` namespace. To show workflows, a token with the read
role on the namespaces in `connection.namespaces` is enough. The workflow
controls (start, signal, update, cancel, terminate, rerun) need the write
role.
See the Temporal documentation on server security for the details. The token
is read at startup. Restart the backend after it is replaced.

## Large payloads (External Storage)

Workers can keep large payloads out of the workflow history with
[Temporal External Storage](https://docs.temporal.io/external-storage)
(public preview in the Temporal SDKs, TypeScript SDK 1.21 or later): the
SDK stores payloads above a threshold (default 256 KiB) in S3 with the S3
driver, and the history keeps a reference with the bucket, key and SHA-256
of the stored object. The workers set it up. This plugin only shows where the payload is.

```ts
import { S3Client } from '@aws-sdk/client-s3';
import { ExternalStorage } from '@temporalio/common';
import { S3StorageDriver } from '@temporalio/external-storage-s3';
import { AwsSdkS3StorageDriverClient } from '@temporalio/external-storage-s3-aws-sdk';

const driver = new S3StorageDriver({
  client: new AwsSdkS3StorageDriverClient(
    new S3Client({ region: 'us-east-1' }),
  ),
  bucket: 'temporal-payloads',
});
const dataConverter = {
  externalStorage: new ExternalStorage({ drivers: [driver] }),
};
// The same data converter for Worker.create() and new Client().
```

For an S3-compatible service (RustFS, MinIO), give the `S3Client` an
`endpoint` and `forcePathStyle: true`. Temporal does not delete stored
objects: give the bucket a lifecycle rule that keeps objects longer than the
longest workflow run plus the namespace retention period. In a monorepo,
`@temporalio/common` and `@temporalio/proto` must share one copy of
`protobufjs`. With two copies (another dependency wants protobufjs 7), the SDK
fails with "type must be a Type". Adding a `protobufjs@^8` dependency in the
root package fixes the layout.

Backstage does not read the stored payloads. The plugin has no AWS
dependency and needs no credentials or access to the bucket, so installing
a plugin that shows workflows does not give it access to your data. Where a
payload would be shown, the plugin shows where it is stored:

- the input and output of a step (the step panel) and the memo of a
  workflow: "Stored in External Storage", the size the reference records,
  the location `s3://bucket/key` and the SHA-256 of the stored object, each
  with a copy button, and no content.
- the History tab and the raw events of a step show the events as JSON. A
  stored payload appears in it as `{ "encoding": …, "external": { store,
bucket, key, size, sha256 } }`, not as a card.
- the LLM panel of a model call whose result is stored there says that the
  record is not available and shows where it is. See
  [Model calls and tool calls](screens-and-features.md#model-calls-and-tool-calls).
- the step summaries and event group labels are read from the history. The
  SDK passes them through the same External Storage pass as other
  payloads, so a summary or label above the threshold is stored too. TypeScript
  SDK 1.24 does this for every payload of the pass. This was read from its
  source, and the other SDKs were not checked. The plugin does not read it: the
  step is named by its type and the group by its ID.

To get from the reference to the object, set a link template. `{bucket}` and
`{key}` are replaced with the URL-encoded bucket and key of the reference,
and the **Open** link appears next to the location:

![The step panel showing an External Storage reference: Stored in External Storage, 1 MB, an s3://temporal-payloads/… location, a SHA-256, copy buttons and an Open link. The plugin does not show the stored content.](../images/external-storage.png)

```yaml
temporal:
  externalStorage:
    objectUrl: https://console.example.com/s3/{bucket}?prefix={key}
```

Only templates that start with `https:` are used. With anything else, or
without the setting, there is no link. The bucket and the key come from the
workflow history, so they are encoded and a link is made only when the
result is an `https:` URL whose path has no `.` or `..` segment and still
starts with the path of the template up to the first placeholder. The link
opens the page of your own console, and the permissions of that console
decide who can read the object.

With `{bucket}` in the template, whoever writes the history (the workers
and the clients of the namespace) chooses the bucket of the link. On a
domain shared by many tenants, such as `{bucket}.s3.amazonaws.com`,
`s3.amazonaws.com/{bucket}`, `{bucket}.blob.core.windows.net` or
`storage.googleapis.com/{bucket}`, that bucket can belong to anyone. Write the bucket of your workers into the
template there (`https://temporal-payloads.s3.amazonaws.com/{key}`), and
keep `{bucket}` for a console or a domain that only serves your own
buckets.

To show the bucket in the catalog, create a `Resource` entity for it and
let the `TemporalWorkflow` entity `dependsOn` it. The plugin does not look
bucket entities up.

## Payload decoding (Codec Server)

The backend never holds decryption keys and never decrypts payloads. When
`temporal.codec.endpoint` is set, the browser lazily fetches raw base64
payloads on demand when you open a step (`GET .../events/:eventId/payloads`)
or reads inline `raw` payloads on query and update results, and sends them
directly to `POST <endpoint>/decode` with the `X-Namespace` header. Decoded
plaintext stays in browser memory and is never sent back to Backstage. The
default `TemporalCodecClient` never forwards the Backstage `Authorization`
header to the Codec Server. If your Codec Server requires a separate bearer
token, override `temporalCodecApiRef` in your app.

Configure CORS on your Codec Server for the Backstage frontend origin:

- **Allowed origin (`Access-Control-Allow-Origin`)**: your Backstage frontend
  origin (for example `https://backstage.example.com`). Because
  `temporal.codec.includeCredentials` defaults to `true`, the Codec Server
  **must** return `Access-Control-Allow-Credentials: true` and an explicit
  origin — wildcard `*` is rejected by browsers when credentials are included.
  If your Codec Server does not use cookies and responds with `*`, set
  `temporal.codec.includeCredentials: false`.
- **Allowed methods (`Access-Control-Allow-Methods`)**: `POST`, `OPTIONS`.
- **Allowed headers (`Access-Control-Allow-Headers`)**: `Content-Type`,
  `X-Namespace`, `Authorization`.
- **CSP (`connect-src`)**: if your Backstage deployment uses a strict Content
  Security Policy, add the Codec Server host to `backend.csp.connect-src`.

## Workflow entities

The backend plugin adds the `TemporalWorkflow` kind to the catalog (its
catalog module, `catalogModuleTemporalWorkflowKind`). One entity stands for
one Temporal Workflow Type and its Workflow Definition (the workflow code).
The entity page shows it as **Workflow type**. Its workflow executions are
listed on its Temporal tab.

```yaml
apiVersion: temporal.io/v1alpha1
kind: TemporalWorkflow
metadata:
  name: order-workflow
  description: Reserves stock and confirms an order.
spec:
  owner: group:default/orders-team # required
  workflowType: orderWorkflow # required
  taskQueue: orders
  namespace: default # optional, defaults to connection.defaultNamespace
  system: shop
  lifecycle: production
  dependsOn: [resource:default/orders-db]
```

| Field       | Relations                    |
| ----------- | ---------------------------- |
| `owner`     | `ownedBy` / `ownerOf`        |
| `system`    | `partOf` / `hasPart`         |
| `dependsOn` | `dependsOn` / `dependencyOf` |

`spec.contract` (`version`, `operations`) declares an optional versioned JSON
Schema contract for the workflow. Each operation entry specifies a unique
`name`, optional `description`, `inputSchema`, and `outputSchema` so external
callers and orchestrators can validate inputs and outputs at runtime without
sharing code packages. `inputSchema` and `outputSchema` use **JSON Schema
draft-07** (matching Backstage Catalog validation) and may include an explicit
`$schema` keyword.
An operation describes starting the entity's `workflowType` (on its
`taskQueue` and `namespace`) with an input that matches `inputSchema`; the
workflow result matches `outputSchema`. The plugin does not interpret
`version`: callers compare it as an exact string.

`spec.definition` (`format`, `target`) points to the file of the workflow
for its **Definition** tab: a YAML workflow (`serverless-workflow`), drawn as
a graph. See [Workflow definitions](screens-and-features.md#workflow-definitions).

The workflow executions of the entity are those with that workflow type (and task
queue, when set), or with the entity reference
(`temporalworkflow:default/order-workflow`) in the `searchAttributes.entityRef`
attribute. `workflowType`, `taskQueue` and `namespace` follow the same rules
as the annotations. Allow the kind in `catalog.rules`.

A component (or any entity) that uses a workflow lists it in the standard
`spec.dependsOn`:

```yaml
kind: Component
spec:
  dependsOn:
    - temporalworkflow:default/order-workflow
```

The catalog adds `dependsOn` / `dependencyOf`. The component's Temporal tab
then lists the workflow types it depends on (**Workflow types**), and its
workflow executions are its own (from the annotations, if any) together with
those of each workflow type entity. Executions of a workflow type entity
link to it. The merged execution list includes
at most 20 of those workflow types (in the order of their entity references). When
there are more, the tab says it is showing executions of the first 20 of N
types. Open a type in **Workflow types** above to see its executions. Only
one level of `dependsOn` is followed: `dependsOn` of a `TemporalWorkflow`
entity is not followed, and a TemporalWorkflow entity's own tab lists only
that type. Workflow entities in another Temporal
namespace than the component's, or that the user may not read
(`temporal.workflow.read`), are left out. `dependsOn` is used rather than a
new relation type because it means what the link means ("needs this to
work"), the catalog graph and the about card already show it, and it needs
no processor for other kinds.

## Annotations

| Annotation                  | Meaning                                             |
| --------------------------- | --------------------------------------------------- |
| `temporal.io/namespace`     | Temporal namespace; defaults to `defaultNamespace`. |
| `temporal.io/task-queue`    | Task queue of the entity's workflows.               |
| `temporal.io/workflow-type` | Workflow types, separated by commas.                |

```yaml
metadata:
  annotations:
    temporal.io/namespace: default
    temporal.io/task-queue: orders
    temporal.io/workflow-type: orderWorkflow,paymentWorkflow
```

These annotation keys are chosen by this unofficial plugin. They are not
defined by Temporal.

An entity's workflows are the executions that match the task queue **and** one
of the workflow types (each is optional), **or** carry the entity reference in
the `searchAttributes.entityRef` attribute, when that is configured. Annotation
values may only contain letters, digits and `. _ - : /`. Other values are
rejected so they cannot change the visibility query.

## Frontend wiring (legacy frontend system)

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
```

`EntityPage.tsx`:

```tsx
import {
  EntityTemporalContent,
  isTemporalAvailable,
} from '@kwkevinchan/backstage-plugin-temporal';

<EntityLayout.Route path="/temporal" title="Temporal" if={isTemporalAvailable}>
  <EntityTemporalContent />
</EntityLayout.Route>;
```

Add the route to the entity page of every kind that can carry the
annotations. The plugin does not depend on the entity kind.

For `TemporalWorkflow` entities, add a page to the `EntitySwitch`:

```tsx
import {
  EntityTemporalRelatedWorkflowsCard,
  EntityTemporalWorkflowSummaryCard,
  getDependsOnTemporalWorkflowRefs,
  isTemporalWorkflowEntity,
} from '@kwkevinchan/backstage-plugin-temporal';

const temporalWorkflowPage = (
  <EntityLayout>
    <EntityLayout.Route path="/" title="Overview">
      <Grid container spacing={3}>
        <Grid item md={6} xs={12}>
          <EntityAboutCard />
        </Grid>
        <Grid item md={6} xs={12}>
          <EntityTemporalWorkflowSummaryCard />
        </Grid>
      </Grid>
    </EntityLayout.Route>
    <EntityLayout.Route path="/temporal" title="Temporal">
      <EntityTemporalContent />
    </EntityLayout.Route>
  </EntityLayout>
);

<EntitySwitch>
  <EntitySwitch.Case
    if={isTemporalWorkflowEntity}
    children={temporalWorkflowPage}
  />
  {/* ... */}
</EntitySwitch>;
```

`EntityTemporalRelatedWorkflowsCard` lists the workflow entities of a
component (use it with
`if={e => getDependsOnTemporalWorkflowRefs(e).length > 0}`).

The Temporal page (`App.tsx` and the sidebar in `Root.tsx`):

```tsx
import { TemporalPage } from '@kwkevinchan/backstage-plugin-temporal';
import AccountTreeIcon from '@material-ui/icons/AccountTree';

<Route path="/temporal" element={<TemporalPage />} />;

<SidebarItem icon={AccountTreeIcon} to="temporal" text="Temporal" />;
```

`EntityTemporalContent` and `TemporalPage` show the buttons of the
operations by themselves, first in the action bar and above the lists. The
`workflowActions`, `workflowListActions` and `scheduleActions` props add
yours after them.
