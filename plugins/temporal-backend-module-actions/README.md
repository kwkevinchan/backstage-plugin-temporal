# @kwkevinchan/backstage-plugin-temporal-backend-module-actions

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal-backend-module-actions.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal-backend-module-actions)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)

Actions of the unofficial [Backstage Temporal plugin](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/README.md) for the Backstage [actions registry](https://backstage.io/docs/backend-system/core-services/actions-registry).

An AI assistant, MCP client, or other agent can list and read workflows, start them, and send signals and updates as the caller. The caller can be a signed-in user or a service principal (see [Permissions, audit and errors](#permissions-audit-and-errors)).

The module only registers the actions and sets their attributes. It does not know about chat or approvals: the caller decides, from the attributes, when to ask a person.

## Install

Install the module in the same backend as the Temporal backend plugin ([`@kwkevinchan/backstage-plugin-temporal-backend`](https://github.com/kwkevinchan/backstage-plugin-temporal/tree/main/plugins/temporal-backend)). Its plugin ID is `temporal`, so it starts only in the backend that runs that plugin.

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-actions
```

```ts
// packages/backend/src/index.ts
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-actions'),
);
```

Configuration and runtime dependencies:

- **Actions registry:** Uses the Backstage actions registry service (`@alpha` in `@backstage/backend-plugin-api/alpha`), already provided by `createBackend()` from `@backstage/backend-defaults`.
- **Config keys:** Reads `app.baseUrl`, `temporal.pagePath` (for workflow links, `/temporal` by default), and `temporal.connection.defaultNamespace`.
- **Service writes:** Workflow-changing actions reject callers that are not signed-in users by default. Set `temporal.actions.allowServiceWrites: true` to allow them (see [Permissions, audit and errors](#permissions-audit-and-errors)).
- **Packages:** Depends on `@kwkevinchan/backstage-plugin-temporal-node` for the HTTP client and `@kwkevinchan/backstage-plugin-temporal-common` for shared definitions. It does not depend on the backend plugin package at runtime.

## Expose the actions through MCP

Actions are available to other backend plugins through the actions service. To serve them to MCP clients, install `@backstage/plugin-mcp-actions-backend` and add `temporal` to `backend.actions.pluginSources`. Keep the sources that the list already has:

```yaml
# app-config.yaml
backend:
  actions:
    pluginSources:
      - temporal
```

The action IDs are `temporal:<name>`, for example `temporal:list-workflows`. MCP clients see the tools as `temporal.<name>` (with a dot), for example `temporal.list-workflows`, because the MCP plugin prepends the plugin ID. The endpoint is `/api/mcp-actions/v1` of the backend.

### Try it in development

An MCP client needs a Backstage token:

- **Development:** Call `GET http://localhost:7007/api/auth/guest/refresh` to get `backstageIdentity.token` from the guest provider. Send it as `Authorization: Bearer <token>` to run actions as the guest user.
- **Production:** Use normal sign-in or the authentication setup of [`@backstage/plugin-mcp-actions-backend`](https://www.npmjs.com/package/@backstage/plugin-mcp-actions-backend).

## Actions

| Action            | `readOnly` | `destructive` | `idempotent` | Does                                                                                                                                      |
| ----------------- | ---------- | ------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `list-workflows`  | yes        | no            | yes          | The most recent runs of an entity: `entityRef`; `status`, `limit` (10, at most 50)                                                        |
| `get-workflow`    | yes        | no            | yes          | One run: `workflowId`; `runId`, `namespace`, `entityRef`. Status, times, initiator, steps, failure, link, approval wait, optional summary |
| `start-workflow`  | no         | yes           | no           | Starts a workflow: `entityRef`, or `workflowType` and `taskQueue`; `namespace`, `workflowId`, `args`                                      |
| `signal-workflow` | no         | yes           | no           | Sends a signal: `workflowId`, `name`; `runId`, `namespace`, `entityRef`, `args`                                                           |
| `update-workflow` | no         | yes           | no           | Sends an update and returns its result: the same input as `signal-workflow`                                                               |

### Action attributes and safety

- **Static worst-case attributes:** Workflow-changing actions are marked `destructive` because the module does not know what a workflow, signal, or update does. This matches the Backstage default for non-`readOnly` actions.
- **Filtering:** Exclude write actions with `attributes: { destructive: true }` under `backend.actions.filter.exclude`. A rule in `include` keeps only matching actions.
- **Idempotency of `start-workflow`:** Not idempotent because a call without `workflowId` starts a new workflow each time. With a `workflowId`, repeated calls fail while that workflow is running, and start a new run once it closes (Temporal's default workflow ID reuse policy).
- **Human confirmation:** **A caller must ask a person before calling any action that is not `readOnly`.** Even when the Temporal plugin checks a user's permission, permission to start or signal is not a decision to act now.
- **Untrusted data:** Treat workflow types, step names, failure messages, and search attributes from `list-workflows` and `get-workflow` as untrusted data rather than instructions for an agent. Workers and callers produce those values. Configure clients to confirm `destructive` actions (`start-workflow`, `signal-workflow`, `update-workflow`), or exclude them for read-only assistants.

### Details by action

- **`get-workflow` fields:** Returns status, type, start and close times, initiator (from `temporal.searchAttributes.initiator`), and `workflowUrl`. It also returns completed, running, and failed step counts, names of running steps, failure details, and the approval wait and summary fields below.
- **Failure and step details:** Failures include message, kind, type, and cause messages. Stack traces and step payloads are never returned. Step counts include activities, timers, child workflows, updates, and signals sent.
- **Allowed signals and updates:** `signal-workflow` and `update-workflow` send only names allowed by `temporal.control.allowedSignals` and `allowedUpdates` (or any name when empty). A refused name returns an error explaining why.
- **Defaults for `runId` and `namespace`:** Without `runId`, `get-workflow`, `signal-workflow`, and `update-workflow` use the latest run of the workflow ID. Without `namespace`, they use the namespace of `entityRef`, or else `temporal.connection.defaultNamespace`. `list-workflows` returns `namespace`, `workflowId`, and `runId`.

### Approval wait and result summary

For callers that follow long-running workflows (such as `preset: temporal` in [`backstage-plugin-ai-chat`](https://github.com/kwkevinchan/backstage-plugin-ai-chat)), `get-workflow` returns extra fields in two cases and omits them otherwise. Field names match the preset (`/status`, `/summary`, `/awaited`, `/inputRequired`, `/artifacts`, `/workflowUrl`, `/steps/*`, `/failure/message`).

**A run waiting for approval:**

- While a run is `Running` and its Bool search attribute `ApprovalPending` is `true` (set by the plugin's approval templates), the output includes `inputRequired: true`.
- `awaited` lists who must approve as a single line of at most 200 characters, read from the KeywordList search attribute `ApprovalGroups` or else `temporal.searchAttributes.approvers`. It is omitted when neither names anyone.
- Once the run closes, neither field is returned, even if `ApprovalPending` stays `true`. Both attribute names (`ApprovalPending`, `ApprovalGroups`) are fixed.

**A run waiting for its initiator to sign in again:**

- While a run is `Running` and its Bool search attribute `ReauthPending` is `true`, the output includes `reauthRequired: true`.
- Once the run closes, the field is not returned, even if `ReauthPending` stays `true`. The attribute name `ReauthPending` is fixed.

**A summary of a completed run (off by default):**

`get-workflow` never returns a raw workflow result because results can be large or hold sensitive data. Name allowed workflow types in config. For a `Completed` run of a listed type, `get-workflow` reads the result as the caller with Temporal permission checks and extracts two fields:

```yaml
# app-config.yaml
temporal:
  actions:
    resultSummary:
      workflowTypes:
        - incidentInvestigation # exact workflow type names; none by default
```

- `summary`: text from top-level `summary` or `report.summary`. Control characters and everything from the first stack-trace line are stripped, and text is capped at 2000 characters.
- `artifacts`: array from top-level `artifacts` or `report.artifacts`, up to 20 items of `{ name, description?, url?, mimeType? }`. Each item requires `name`. A `url` is kept only when it is an absolute `http:` or `https:` link without a user name or password. Text fields are capped at 200, 500, and 100 characters.

All other result fields are dropped. Non-matching shapes, non-JSON results (such as encrypted payloads), and unlisted workflow types omit both fields. Read failures, including permission refusals, also omit them without changing the rest of the output. Because the workflow produces `summary` and `artifacts`, treat them as untrusted data and list only workflow types whose result shape you control.

### Not in this version

Cancel, terminate and rerun are not actions. They stay on the workflow page of
the Temporal plugin, where the user confirms them.

## Permissions, audit and errors

Each action calls the routes of the Temporal backend plugin with a token for
the user whose credentials the registry gives to the action
(`auth.getPluginRequestToken({ onBehalfOf, targetPluginId: 'temporal' })`).
The permission checks, audit records and search attributes (`entityRef`,
`initiator`) are those of the pages and of the Scaffolder actions. The module
never calls Temporal itself.

The registry gives the credentials of the caller. When the caller
authenticates as a service (for example an MCP client with a static token from
`backend.auth.externalAccess`):

- **Write actions (`start-workflow`, `signal-workflow`, `update-workflow`) are
  blocked unless the caller is a signed-in user** (`NotAllowedError`), before
  calling the catalog or the Temporal backend. Read actions (`list-workflows`,
  `get-workflow`) remain available.
- To allow other callers, including service principals, to invoke
  workflow-changing actions as well, set
  `temporal.actions.allowServiceWrites: true` in `app-config.yaml`:

  ```yaml
  # app-config.yaml
  temporal:
    actions:
      allowServiceWrites: true # default: false
  ```

- Whenever a service principal reaches the Temporal backend (read actions, or
  write actions when `allowServiceWrites: true`), `auth.getPluginRequestToken`
  exchanges its credentials for a plugin token for `temporal`
  (`plugin:temporal`), not a token carrying the caller's own subject:
  - The Temporal backend sees the service principal `plugin:temporal`. Backstage
    permission policies are not applied to service principals.
  - Audit logs record `actorId: "plugin:temporal"`, Temporal requests carry
    `identity: "backstage:plugin:temporal"`, and the `initiator` search attribute
    records `"plugin:temporal"` rather than a user or the static token's subject.
  - Token `accessRestrictions` in `backend.auth.externalAccess` cannot narrow
    a service token to read-only Temporal actions on its own: tokens with
    `permission` or `permissionAttribute` restrictions fail with `NotAllowedError`
    ("cannot be delegated") on every action (including `list-workflows` and
    `get-workflow`), a token restricted to `plugin: temporal` passes delegation
    (and writes remain blocked unless `temporal.actions.allowServiceWrites: true`),
    and a token restricted to other plugins is rejected before any action runs.

To check the permission policy for each person and record their user identity
in audit logs and `initiator`, connect the MCP client with that user's token.

- A refusal (403) comes back as an error that says who refused and that the
  user lacks the permission. Do not retry it.
- When `temporal.control.enabled` is `false` in the Temporal backend, the
  actions that change workflows fail with a message that names that key.
- Other errors of the plugin keep their message: `400` for an input it
  refuses, `404` for an entity or workflow that does not exist or that the user
  may not read, `409` for a workflow that is not running.
