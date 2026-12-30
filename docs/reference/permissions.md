# Permissions and workflow controls

All plugin permissions, conditional rules, workflow controls (`temporal.control`), pause/unpause, and approval notifications. Terminology follows the [Glossary](../glossary.md).

## Permissions

| Permission                    | Resource type       | Used for                                                                                                                                 |
| ----------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal.workflow.read`      | `catalog-entity`    | Workflow list, details, step graph, progress, event history, inputs and results, failure details, model call records, Zigflow definition |
| `temporal.workflow.list`      | `temporal-workflow` | Temporal page and its schedules; everything of `temporal.workflow.read` for a workflow opened without an entity                          |
| `temporal.workflow.query`     | `catalog-entity`    | Run a query chosen by the user (the Query dialog)                                                                                        |
| `temporal.workflow.start`     | `catalog-entity`    | Start a workflow of the entity or from the Temporal page; pause, resume and run its schedules                                            |
| `temporal.workflow.signal`    | `catalog-entity`    | Send a signal to a running or paused workflow                                                                                            |
| `temporal.workflow.pause`     | `catalog-entity`    | Pause a running workflow or unpause a paused one. The routes exist only when `temporal.control.pauseEnabled` is true                     |
| `temporal.workflow.update`    | `catalog-entity`    | Send an update (also used by the example custom action)                                                                                  |
| `temporal.workflow.cancel`    | `catalog-entity`    | Ask a running workflow to cancel                                                                                                         |
| `temporal.workflow.terminate` | `catalog-entity`    | Terminate a running workflow, with a reason                                                                                              |
| `temporal.workflow.rerun`     | `catalog-entity`    | Start a run again with the same input                                                                                                    |

The plugin registers the permissions and checks them on every request. The
entity permissions use the entity as the resource. `temporal.workflow.list`
allows the Temporal page, which lists the workflows of the allowed
namespaces, and opening any of them without an entity, with everything
`temporal.workflow.read` shows. It is a resource permission on the
`temporal-workflow` resource type (a workflow): a policy can allow it,
deny it, or return a conditional decision with these rules (see
[Workflow conditions](#workflow-conditions)). An unconditional
ALLOW lets a user read every workflow. When a
request names an entity (`entityRef`), the entity permissions are checked as
before. Whoever may read a workflow sees all of it: the inputs and results,
the event history, the whole failures (stack trace and cause chain) and the
records of its model calls (see [Security](security.md)).
Access is open by default: with the permission
framework disabled, or with the allow-all policy (as in the development
backend), every signed-in user can read every entity's workflows. To restrict
it, handle these permissions in your Backstage permission policy. Both are
resource permissions on the catalog entity, so a policy can reuse catalog
rules. For example, to give access to the owners of the entity:

```ts
import {
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import { isResourcePermission } from '@backstage/plugin-permission-common';

if (
  request.permission.name.startsWith('temporal.') &&
  isResourcePermission(request.permission, 'catalog-entity')
) {
  // Owners are whoever the catalog entity says: restrict who can register
  // or edit catalog entities.
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.info.ownershipEntityRefs ?? [],
    }),
  );
}
```

The permission backend sends this conditional decision to the catalog to
resolve. This is covered by an integration test in the backend plugin.

### Workflow conditions

The backend plugin registers these rules for the `temporal-workflow`
resource type, used by `temporal.workflow.list`:

| Rule                | Params          | Allows the workflows                                                  |
| ------------------- | --------------- | --------------------------------------------------------------------- |
| `HAS_WORKFLOW_TYPE` | `workflowTypes` | of one of these workflow types                                        |
| `HAS_TASK_QUEUE`    | `taskQueues`    | on one of these task queues                                           |
| `IN_NAMESPACE`      | `namespaces`    | of one of these Temporal namespaces                                   |
| `IS_INITIATOR`      | `claims`        | started by one of these users (`temporal.searchAttributes.initiator`) |

For the Temporal page, the conditions become a Temporal visibility query
that is added to the list query (`allOf` with AND, `anyOf` with OR).
`IN_NAMESPACE` is decided for the namespace being listed, because a
visibility query cannot filter on the namespace. A list whose conditions
match no workflow of the namespace is refused (403). `not` is only accepted
around `IN_NAMESPACE`. `IS_INITIATOR` allows nothing when the initiator
search attribute is not configured. A workflow opened without an entity is
checked against the same rules.

For example, to let users see the workflows they started in the `default`
namespace:

```ts
import {
  createTemporalWorkflowConditionalDecision,
  temporalWorkflowConditions,
} from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';
import { isResourcePermission } from '@backstage/plugin-permission-common';

if (isResourcePermission(request.permission, 'temporal-workflow')) {
  return createTemporalWorkflowConditionalDecision(request.permission, {
    allOf: [
      temporalWorkflowConditions.inNamespace({ namespaces: ['default'] }),
      temporalWorkflowConditions.isInitiator({
        claims: user?.info.ownershipEntityRefs ?? [],
      }),
    ],
  });
}
```

A backend module can add more rules with
`coreServices.permissionsRegistry.addPermissionRules` and
`temporalWorkflowPermissionResourceRef` from
`@kwkevinchan/backstage-plugin-temporal-node/alpha`. A rule's `toQuery`
returns a visibility query (the part after `WHERE`).

## Workflow controls

> **Security.** The operations are on by default. Without a permission
> policy (the allow-all policy), every signed-in user may start, cancel and
> terminate workflows. `allowedSignals` and `allowedUpdates` only limit the
> names of signals and updates; they do not stop cancel or terminate.
> Restrict the operations with a policy (below) or turn them off.

The operations that change workflows (start, signal, update, cancel,
terminate, rerun, pause and unpause, custom actions, and pause, resume
and run now on schedules) come with the two core packages: the routes
with the backend plugin, the buttons with the frontend plugin. Turn them
all off with one key, read by both:

```yaml
temporal:
  control:
    enabled: false
```

The backend then serves none of those routes (they answer 404 without a body), ignores the
custom actions that modules add (with a warning in the log, while the modules
still start), and the pages show no buttons for them. Reading, Query and the
Definition tab are not affected. The Scaffolder steps `temporal:workflow:start`,
`temporal:workflow:signal` and `temporal:workflow:update` fail with a message that names the key.
`temporal:workflow:wait` keeps working. Query needs `temporal.workflow.query`
and is never turned off by this key.

Pause and unpause are separate and off by default. Set
`temporal.control.pauseEnabled: true` on the backend and the frontend,
and enable `frontend.WorkflowPauseEnabled` on Temporal Server 1.30 or
newer. The same permission, `temporal.workflow.pause`, allows both. A
paused workflow is still open: it is not finished, it cannot be rerun,
and its history can still change. Terminate ends it at once. A signal is
queued until it is unpaused. A cancellation request is recorded and takes
effect after unpause. Query and update are rejected while it is paused.
Listing or recognizing `Paused` does not need `pauseEnabled`. Servers
older than 1.30 reject a visibility filter of `ExecutionStatus = 'Paused'`.

The details page has an action bar with the operations that fit the run:

- running: **Signal…**, **Update…**, **Cancel**, **Terminate**, and **Pause** when `pauseEnabled` is true.
- paused: **Signal…**, **Cancel**, **Terminate**, and **Unpause** when `pauseEnabled` is true. **Update…** stays visible and disabled.
- closed: **Rerun** (not offered while the run is paused).
- always: **Query…** (also when `temporal.control.enabled` is false). A query of a paused run answers 409.

Pause and Unpause ask for confirmation and take an optional reason, kept
in the history with the caller's identity.

Cancel and Terminate ask for confirmation. Terminate needs a reason, which is
kept in the history. Rerun starts a new workflow with the input, workflow
type, task queue, memo, timeouts, retry policy and search attributes of the
run's start event, under a new workflow ID, and opens it. The Signal, Update
and Query dialogs offer the names the workflow defines, take the arguments as
JSON, and show the result or error (such as an update validator message). The
backend reads those names with the Temporal SDK `__temporal_workflow_metadata`
query and lists them at `GET .../message-definitions`, and any name can be
typed.

![The Terminate dialog on a running deployment workflow.](../images/controls.png)

A `TemporalWorkflow` entity can describe the signals, updates and queries of
its workflow in `spec.messages`. The dialogs then show the description,
fill the arguments with the example and, for a signal, update or query with
an `inputSchema` (JSON Schema of its one argument), show a form instead of
the JSON field (with `@rjsf/core`, as in the Scaffolder). An input schema
whose JSON is larger than 64 KiB (65536 characters) or nested more than 32
levels deep, a schema that cannot be compiled, or a form that fails while
it is shown gives the JSON field with a note instead. `userField` names a
property of the argument that is filled with the signed-in user's entity
reference and cannot be changed in the form. The workflow should still check
it, since a request can be sent without the form. Message definitions the entity
describes are listed even when no worker answers the metadata query.

```yaml
spec:
  workflowType: releaseWorkflow
  messages:
    updates:
      - name: approve
        description: Approve or reject the release
        inputSchema:
          type: object
          required: [approved]
          properties:
            approved: { type: boolean, title: Approve }
            comment: { type: string, title: Comment }
            by: { type: string, title: Approver }
        example: { approved: true }
        userField: by
    queries:
      - name: approvalState
        description: Phase, pending approvals and the decision
```

The backend reads the entity of the run (the entity the page is shown for,
one it depends on, or the one that matches the workflow type and task queue)
with the caller's permissions. An entity the caller cannot read describes
nothing.

**Start workflow** is on the Temporal tab of `TemporalWorkflow` entities and
on the Temporal page. For an entity, the workflow type and task queue come
from its spec, and the input is filled with `spec.exampleInput` (an array of
arguments, or one value):

```yaml
spec:
  workflowType: ticketWorkflow
  taskQueue: support
  exampleInput:
    title: Printer is out of paper
```

The backend only starts the entity's own workflow types on its task queue.
An entity must declare both; one that leaves either out cannot start workflows.
It sets the `searchAttributes.entityRef` and `searchAttributes.initiator`
attributes (when configured) to the entity and the user. From the Temporal
page, the workflow type and task queue are typed in. Leave the workflow ID
empty to have one made from the workflow type.

![Which checks a request passes. (1) The operation routes are served only when temporal.control.enabled is true, the default; pause and unpause also need temporal.control.pauseEnabled; reads and Query are always served; off answers 404 without a body. (2) The workflow is loaded with the read checks: with ?entityRef=, temporal.workflow.read on that entity, and the workflow must belong to it; without an entity, temporal.workflow.list when it allows the workflow; else temporal.workflow.read on the entity in searchAttributes.entityRef. No read access answers 403, a workflow the user may not open 404. Start loads no workflow and skips this step. (3) The permission of the operation (temporal.workflow.signal, update, cancel, terminate, pause, rerun, query, or the permission of a custom action) on the workflow's entity and on the TemporalWorkflow entity it matched through; a workflow without an entity needs an unconditional ALLOW; starting from the Temporal page also needs temporal.workflow.list; denied answers 403 and the button is disabled. (4) Signal and update names must be in allowedSignals and allowedUpdates, else 400; the run must be in a state the operation accepts, else 409; a custom action's filter must accept the run; cancel of an ended chain answers 202. (5) The backend calls Temporal with the user as the identity, and the auditor records every operation and query, allowed or denied.](../images/request-permissions.excalidraw.svg)

Every operation is checked with the permission framework, and a button the
user may not use is disabled with the reason as tooltip. **By default every
operation is allowed**: with the allow-all policy (or the permission framework
off), every signed-in user can use them. The permissions are resource
permissions on the workflow's entity: the entity the page is shown for, else
the entity in the `searchAttributes.entityRef` attribute. When the workflow
belongs to the page's entity through a `TemporalWorkflow` entity it depends on,
that entity must allow the permission too. So must the entity the workflow
records in `searchAttributes.entityRef`, when it is another one. A workflow without
an entity (opened from the Temporal page) is only controlled when the policy
allows the permission without conditions. Starting from the Temporal page
also needs `temporal.workflow.list`. Operations on one workflow and
queries first load it with the read checks. With `entityRef`, the backend checks
`temporal.workflow.read` on that entity and requires the workflow to belong to
it (404 otherwise). Without `entityRef`, it checks `temporal.workflow.list` if
that covers the workflow, or `temporal.workflow.read` on the search-attribute
entity.
A user with `temporal.workflow.signal` but without read access gets 403.
Queries only read the workflow. They need `temporal.workflow.query` besides
the read permission. Denied requests answer 403. Terminate, cancel and
update apply to the workflow's execution chain (`firstExecutionRunId` without
`runId`), so they reach whichever run in the chain is currently running even
after Continue-As-New. Their permissions and entity membership are still checked
on the opened run, assuming runs in one chain belong to the same entity.
While the workflow ID stays constant and Temporal preserves omitted search
attributes, workflow code can change workflow type, task queue, or search
attributes on Continue-As-New. That can associate a continued run with another
entity in environments that match entities or permissions on those fields.
Signal stays locked to the opened run because Temporal's signal API has no
chain check: signal answers 409 (with `continuedAsNewRunId` when continued as
new) if that run is not running. Update and terminate answer 409 when
the chain has ended or the workflow ID now belongs to a different chain. Cancel
answers 202 when the chain has ended, because Temporal does nothing for it. When
the Temporal server does not report the chain ID, these operations act on the
opened run only. Start
and rerun answer 409 when the workflow ID is taken. Schedule operations answer
409 when Temporal refuses the operation in the state of the schedule. Each
operation is recorded with the auditor service (`workflow-start`,
`workflow-signal`, `workflow-update`, `workflow-query`, `workflow-cancel`,
`workflow-terminate`, `workflow-pause`, `workflow-unpause`,
`workflow-rerun`, `workflow-action`), with the user, the
workflow (and `firstRunId` / `scope: 'chain'` for chain operations) and the
operation. The Temporal history shows the user as the identity
(`backstage:user:default/jane`).

```yaml
temporal:
  control:
    # Empty or absent allows every name.
    allowedSignals: [addNote, close]
    allowedUpdates: [setPriority]
    # Off by default. Needs Temporal Server 1.30+ and
    # frontend.WorkflowPauseEnabled.
    pauseEnabled: true
```

A policy that lets only the owners of an entity terminate or cancel its
workflows, and everyone start, signal and update them:

```ts
import {
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import { isPermission } from '@backstage/plugin-permission-common';
import {
  temporalWorkflowCancelPermission,
  temporalWorkflowTerminatePermission,
} from '@kwkevinchan/backstage-plugin-temporal-common';

if (
  isPermission(request.permission, temporalWorkflowTerminatePermission) ||
  isPermission(request.permission, temporalWorkflowCancelPermission)
) {
  // Owners are whoever the catalog entity says: restrict who can register
  // or edit catalog entities.
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.info.ownershipEntityRefs ?? [],
    }),
  );
}
```

To turn an operation off for everyone, return `{ result: AuthorizeResult.DENY }` for
its permission.

Inputs and results (of the workflow and of each activity) are decoded like
the default data converter does and shown as JSON. Payloads that cannot be
decoded are described instead (see
[Payloads the plugin cannot decode](screens-and-features.md#payloads-the-plugin-cannot-decode)).
Whoever may read a workflow sees its inputs and results (see
[Security](security.md)).

## Locking internal execution templates

> **Deprecated (`external-task` mode):** Prefer setting
> `spec.scaffolderExecution: in-process` on `TemporalTemplate` entities with
> `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`.
> Templates using `in-process` mode emit **no** hidden execution templates and
> require no static `externalAccess` service token or custom Permission Policy
> to hide `Template 2+`. The guidance below applies only while migrating
> templates that still use the default `external-task` mode.

Hybrid `kind: TemporalTemplate` processing (`TemporalTemplateEntityProcessor`)
is **disabled by default** (`temporal.templates.enabled: false`). When enabled
with the deprecated default `external-task` mode, each embedded `scaffolder:`
block emits a hidden execution `Template` (`Template 2+`) tagged
`internal-only` and annotated with
`temporal.io/internal-execution-template: 'true'`.

Because `internal-only` is only a tag, you **must** restrict
`catalog.entity.read` on those entities before setting
`temporal.templates.enabled: true` in `app-config.yaml`. Scaffolder resolves
templates through the Catalog using the caller's credentials, so regular users
cannot see Template 2+ in `/create` and cannot start tasks directly to bypass
approval. Service principals (such as the Temporal Worker) do not go through
`PermissionPolicy` and are authorized directly by `ServerPermissionClient`
(subject to any `accessRestrictions` on the token), while `!user` in a policy
represents an unauthenticated call.

### Using the built-in helper (recommended for custom `PermissionPolicy`)

Call `restrictInternalTemporalTemplates` from
`@kwkevinchan/backstage-plugin-temporal-backend/alpha` in
`PermissionPolicy.handle(request, user)` (after any explicit `DENY` checks for
`catalog.entity.read`, so returning `CONDITIONAL` early does not widen access):

```ts
import { restrictInternalTemporalTemplates } from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';

export class MyPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    const decision = restrictInternalTemporalTemplates(request, user);
    if (decision) return decision;

    // ...your other permission rules (e.g. approver group checks)...
    return { result: AuthorizeResult.ALLOW };
  }
}
```

If your policy already returns a custom `catalog.entity.read` conditional
decision, combine `excludeInternalTemporalTemplatesCondition` with `allOf`
instead of returning early:

```ts
import { excludeInternalTemporalTemplatesCondition } from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';

return createCatalogConditionalDecision(request.permission, {
  allOf: [
    excludeInternalTemporalTemplatesCondition,
    // ...your existing catalogConditions
  ],
});
```

See [`examples/temporal-template-approval/permissionPolicy.snippet.ts`](../../examples/temporal-template-approval/permissionPolicy.snippet.ts)
for a complete policy combining template locking with approver group checks, or
[Task 19: Configure Temporal approval roles with Keycloak and Backstage RBAC](../user-guide/19-configure-rbac-with-keycloak.md)
if your organization uses `@backstage-community/plugin-rbac-backend` instead of
a custom TypeScript policy.

## Approvals inbox permissions and `userField`

- Approvers using `/temporal-approvals` (`@kwkevinchan/backstage-plugin-temporal-module-approvals`)
  need `temporal.workflow.list` (to query pending runs per Namespace),
  `temporal.workflow.read` (to inspect details), `temporal.workflow.signal` or
  `temporal.workflow.update` (matching `spec.approval.approve`/`reject`), and
  `temporal.workflow.query` if `spec.approval.summaryQuery` is configured.
- `userField` on a Signal or Update definition (which pre-fills the signed-in
  user ref read-only in the UI) is **audit attribution only** and only applies
  to object-argument handlers. Never rely on `userField` for authorization. Your
  Backstage Permission Policy decides who is allowed to send the approval
  Signal or Update.
- To keep the user who started a run from approving it, set
  `spec.approval.allowSelfApproval: false` on the `TemporalWorkflow` entity
  (default `true`; see [Security](security.md)).
