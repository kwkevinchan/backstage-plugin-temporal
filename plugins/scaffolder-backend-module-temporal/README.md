# @kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)

Scaffolder actions of the unofficial [Backstage Temporal plugin](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/README.md). Templates can start a Temporal workflow, wait for it, and send it a signal or an update.

To pick a workflow in a template form, use the `TemporalWorkflowPicker` field from [`@kwkevinchan/backstage-plugin-scaffolder-module-temporal`](https://github.com/kwkevinchan/backstage-plugin-temporal/tree/main/plugins/scaffolder-module-temporal).

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal
```

```ts
backend.add(import('@backstage/plugin-scaffolder-backend'));
backend.add(
  import('@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal'),
);
```

How the actions call the Temporal backend:

- **Per-user execution:** Actions call the Temporal backend routes **as the user who runs the template**. Permission checks, audit records, and search attributes (`entityRef`, `initiator`) apply just as they do on the UI pages.
- **Separate backends:** The Temporal backend plugin can run in another backend. Actions reach it through the discovery service over HTTP only.
- **Dependencies:** Depends on `@kwkevinchan/backstage-plugin-temporal-node` for the HTTP client and `@kwkevinchan/backstage-plugin-temporal-common` for shared definitions. It does not depend on the backend plugin package at runtime (a Scaffolder-only backend still installs `@temporalio/client` via `-node`).
- **Control toggle:** Starting, signals, and updates require controls to be enabled. When `temporal.control.enabled` is `false` on the Temporal backend, `start` and `signal` fail with a message naming that key, while `wait` keeps working.
- **Wait limit:** The user's token lasts about one hour from task creation, so `wait` is limited to 3600 seconds.

### Service principals and `allowServiceWrites`

A task that does not run as a user (for example, one started with a static token from `backend.auth.externalAccess`) acts as a service principal. The Backstage permission framework allows service principals without consulting the permission policy.

- By default, `temporal:workflow:start`, `temporal:workflow:signal`, and `temporal:workflow:update` refuse non-user initiators with a message naming the setting below. Per-user permissions then apply to every change.
- `temporal:workflow:wait` only reads and continues to accept any initiator.
- To let service-initiated tasks change workflows (accepting that the permission policy does not apply to them), set:

```yaml
temporal:
  scaffolder:
    allowServiceWrites: true
```

This setting defaults to `false` and affects only these Scaffolder actions, not the Temporal backend plugin routes.

When `allowServiceWrites` is `true` and a service principal runs a write action:

- `auth.getPluginRequestToken` exchanges the initiator's credentials for a plugin token issued as `plugin:scaffolder` (not the static token's subject).
- The Temporal backend audit log records `actorId: "plugin:scaffolder"`, Temporal history records identity `backstage:plugin:scaffolder`, and the `initiator` search attribute (when configured) stores `plugin:scaffolder`.
- Static `externalAccess` tokens scoped with `permission` or `permissionAttribute` restrictions cannot be delegated to another plugin and fail with `NotAllowedError`.

## Actions

| Action                     | Input                                                                                                                                                                                                                                                                                                                                               | Output                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `temporal:workflow:start`  | `entityRef`, or `workflowType` and `taskQueue` (and `namespace`); `workflowId`, `args`, `approvers`, `notifyApprovers`                                                                                                                                                                                                                              | `namespace`, `workflowId`, `runId`, `workflowUrl` |
| `temporal:workflow:wait`   | `workflowId`, `runId`, `namespace`, `entityRef`; `untilSearchAttribute` (a Bool search attribute that ends the wait when true), `timeoutSeconds` (600), `intervalSeconds` (5; the pause before the second look, doubled after each look up to 30 seconds; a larger value is a fixed interval), `failIfNotCompleted` (true), `includeResult` (false) | `status`, `runId`, `searchAttributes`, `result`   |
| `temporal:workflow:signal` | `workflowId`, `runId`, `namespace`, `entityRef`; `name`, `args`                                                                                                                                                                                                                                                                                     | `runId`                                           |
| `temporal:workflow:update` | `workflowId`, `runId`, `namespace`, `entityRef`; `name`, `args`                                                                                                                                                                                                                                                                                     | `result`, `runId`                                 |

### Inputs, namespaces, and run resolution

- **`args`, `approvers`, and `notifyApprovers`:** `args` takes an array of arguments, or one value for a single argument. Optional `approvers` takes an array of Backstage entity references (`group:...` or `user:...`) written to `temporal.searchAttributes.approvers` when configured. When `temporal.approval.notifications.enabled` is `true` and the started `TemporalWorkflow` declares `spec.approval`, `start` sends a best-effort Backstage notification linking to `/temporal-approvals` to dynamic `approvers` (or static `spec.approval.approvers`). Set `notifyApprovers: false` on the step or `spec.approval.notifyApprovers: false` on the entity to opt out.
- **Namespace on `start`:** With `entityRef`, `start` uses the entity's namespace (`temporal.io/namespace` annotation or `spec.namespace` on a `TemporalWorkflow`) and ignores `namespace`. Without `entityRef`, it uses `namespace`, or else the default.
- **Namespace on `wait`, `signal`, and `update`:** Uses `namespace`, then falls back to the namespace of `entityRef`, then the default.
- **Default namespace alignment:** The default is `temporal.connection.defaultNamespace` (`default` when unset), read from the Scaffolder backend's `app-config.yaml`. Keep it identical when the Temporal plugin runs in another backend. If they differ, the Temporal backend receives the Scaffolder default and applies its own config. It returns `400` if that namespace is not in `temporal.connection.namespaces`, or `404` if `entityRef` is given and missing there. Without `entityRef`, if both namespaces are allowed, `wait`, `signal`, and `update` can target a same-ID workflow in the other namespace.

### Run lookup, continuation, and results

Every Temporal route that reads or changes a workflow names its run:

- **Omitting `runId`:** Without `runId`, `wait`, `signal`, and `update` look up the latest run as the user running the template. They pick the running run, or else the last closed run. A newly started workflow can take a moment to appear in visibility: `wait` retries until timeout, while `signal` and `update` fail.
- **Always pass `runId` after `start`:** If the workflow ID was used before, the run list can show the earlier run first. `wait` would then report that older run. The run list also needs `temporal.workflow.list` (covering the run) without `entityRef`, and omits child workflows with `entityRef`. Pass `runId` in both cases.
- **Continue-as-new and `untilSearchAttribute`:** `wait` follows runs that continued as new and outputs the final `runId`. A Bool `untilSearchAttribute` ends the wait for both scalar `true` and single-element `[true]`.
- **`signal` and `update` outputs:** `signal` outputs the `runId` it sent to. If a looked-up run continued as new before arrival (a 409 naming the new run), `signal` retries once against that run. An explicit `runId` is never replaced. `update` targets the currently running run of the chain (no retry needed) and outputs the `runId` used to locate it. Its `result` is set whenever the update returns a value, including `null`, and omitted when it returns none. That value is raw JSON, not a payload shell.
- **`wait` with `includeResult: true`:** When the run completes with a result, `wait` writes the payload shell from `GET .../result` (`{ encoding, value }`, `{ encoding, size, undecodable: true, metadata? }`, or `{ encoding, external }`). Multiple payloads become an array of shells. An empty payload list is `null`. Read a JSON result from `result.value`, such as `${{ steps.wait.output.result.value }}`.

```yaml
# A later step reads the JSON with ${{ steps.wait.output.result.value }}
- id: wait
  action: temporal:workflow:wait
  input:
    workflowId: ${{ steps.start.output.workflowId }}
    runId: ${{ steps.start.output.runId }}
    namespace: ${{ steps.start.output.namespace }}
    includeResult: true
```

### Catalog reads, checkpoints, and retries

- **Catalog reads:** `wait`, `signal`, and `update` read the entity from the catalog as the user running the template. An unreadable entity fails instead of falling back to the default namespace. Pass the `namespace` output of `start` to save that read and stay aligned with where the workflow runs.
- **Task output permissions:** `temporal:workflow:wait` writes `searchAttributes` and (when `includeResult` is `true`) `result` to Scaffolder task outputs. Access to those outputs depends on Scaffolder task permissions rather than `temporal.workflow.read` (see the [Security section](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/reference/security.md)).
- **Checkpoints and default workflow IDs:** `start`, `signal`, and `update` record checkpoints so retried tasks do not repeat them. When `workflowId` is omitted on `temporal:workflow:start`, the action builds `<workflow>-<taskId>-<stepId>` from the workflow type (or entity name), task ID, and step ID. It starts that workflow with `workflowIdReusePolicy: REJECT_DUPLICATE`. Even if that run closed before a retry (for example, before the checkpoint saved), Temporal refuses reuse and the action fails with a conflict. Passing an explicit `workflowId` keeps Temporal's default reuse policy.
- **Dry runs:** Dry runs start and send nothing.

## Example

```yaml
parameters:
  - title: Release
    properties:
      service:
        type: string
steps:
  - id: start
    action: temporal:workflow:start
    input:
      entityRef: temporalworkflow:default/release
      args:
        service: ${{ parameters.service }}
  - id: pending
    action: temporal:workflow:wait
    input:
      workflowId: ${{ steps.start.output.workflowId }}
      runId: ${{ steps.start.output.runId }}
      namespace: ${{ steps.start.output.namespace }}
      untilSearchAttribute: ApprovalPending
output:
  links:
    - title: Release workflow
      url: ${{ steps.start.output.workflowUrl }}
```

Approving it from another template:

```yaml
parameters:
  - title: Approve a release
    required: [workflow]
    properties:
      workflow:
        title: Release
        type: string
        ui:field: TemporalWorkflowPicker
        ui:options:
          entityRef: temporalworkflow:default/release
          searchAttribute: ApprovalPending
steps:
  - id: approve
    action: temporal:workflow:update
    input:
      workflowId: ${{ parameters.workflow }}
      name: approve
      args:
        approved: true
        by: ${{ user.ref }}
```

`workflowUrl` links to the Temporal page of the frontend plugin
(`/temporal/...` under `app.baseUrl`). Set `temporal.pagePath` when the app
mounts the page elsewhere.

## Notify when a decision is needed

After `wait` returns because `untilSearchAttribute` is `true`, a later step can send a Backstage notification linking to the run.

- Install [`@backstage/plugin-scaffolder-backend-module-notifications`](https://github.com/backstage/backstage/tree/master/plugins/scaffolder-backend-module-notifications) (for `notification:send`), `@backstage/plugin-notifications-backend`, and the notifications frontend page.
- See [`examples/templates/release-with-notification.yaml`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/examples/templates/release-with-notification.yaml) for a complete template.

```yaml
steps:
  - id: start
    action: temporal:workflow:start
    input:
      entityRef: temporalworkflow:default/release
      args:
        service: ${{ parameters.service }}
  - id: pending
    action: temporal:workflow:wait
    input:
      workflowId: ${{ steps.start.output.workflowId }}
      runId: ${{ steps.start.output.runId }}
      namespace: ${{ steps.start.output.namespace }}
      untilSearchAttribute: ApprovalPending
  - id: notify
    action: notification:send
    input:
      recipients: entity
      entityRefs:
        - ${{ parameters.notifyEntityRef }}
      title: A release is waiting for approval
      info: Open the workflow to approve or reject it.
      link: ${{ steps.start.output.workflowUrl }}
      severity: high
```

This only works while the template is still running:

- `wait` can run for at most 3600 seconds (the user's token expires). If it
  times out, the notification step does not run.
- Only the first decision point is covered. Later approvals happen after the
  template has finished, so this step cannot notify for them.
- The recipients are whatever the template writes: a fixed entity, or a
  parameter such as `notifyEntityRef` above.

For a long approval, or for later decision points, do not keep the template
waiting. Have the workflow itself send the notification when it reaches that
point, from an activity that calls the Backstage notifications API. That is
your workflow code, not this plugin. The plugin does not watch Temporal in
the background to send notifications.

Calling the notifications API from an activity:

- Follow [Notifications usage](https://backstage.io/docs/notifications/usage) and configure a static token under `backend.auth.externalAccess` ([Service-to-service auth: Static Tokens](https://backstage.io/docs/auth/service-to-service-auth#static-tokens)) sent in the `Authorization` header.
- In `@backstage/plugin-notifications-backend@0.6.10` (Backstage 1.56), `POST /api/notifications` is a deprecated alias of `POST /api/notifications/notifications`. Both work in that version, and the latter is the current path.

A minimal activity:

```ts
await fetch(`${backstageBaseUrl}/api/notifications/notifications`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.BACKSTAGE_NOTIFICATIONS_TOKEN}`,
  },
  body: JSON.stringify({
    recipients: { type: 'entity', entityRef: 'group:default/team' },
    payload: {
      title: 'A release is waiting for approval',
      description: 'Open the workflow to approve or reject it.',
      link: workflowUrl,
      severity: 'high',
    },
  }),
});
```

The token is a Backstage service credential (a static token, or another
service-to-service method from that same auth document). It is not the token
of the user who started the workflow.
