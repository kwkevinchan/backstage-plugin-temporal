# `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`

In-process Temporal activity worker module for the unofficial Backstage Temporal plugin. It executes embedded `scaffolder:` blocks of `TemporalTemplate` entities directly inside the Backstage backend process when a template opts into `spec.scaffolderExecution: in-process`.

## Installation

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker
```

Register the module in `packages/backend/src/index.ts`:

```ts
backend.add(
  import(
    '@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker'
  ),
);
```

## Configuration

The worker is disabled by default (`temporal.scaffolderWorker.enabled: false`). When disabled, the module does not connect to Temporal and does not register startup hooks.

```yaml
temporal:
  connection:
    address: localhost:7233
    defaultNamespace: default
    namespaces:
      - default
  templates:
    enabled: true
  scaffolderWorker:
    enabled: true
    taskQueue: backstage-scaffolder-worker
    namespace: default
    allowedActions:
      - fetch:template
      - publish:github
      - catalog:register
    maxConcurrentActivityTaskExecutions: 4
    heartbeatIntervalMs: 15000
    shutdownGraceTimeMs: 30000
```

| Key                                                             | Default                                | Description                                                                                                 |
| --------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `temporal.scaffolderWorker.enabled`                             | `false`                                | Start the in-process Temporal activity worker.                                                              |
| `temporal.scaffolderWorker.taskQueue`                           | `'backstage-scaffolder-worker'`        | Temporal task queue polled for `executeScaffolderBlock` activities.                                         |
| `temporal.scaffolderWorker.namespace`                           | `temporal.connection.defaultNamespace` | Temporal namespace to connect to. Must appear in `temporal.connection.namespaces`.                          |
| `temporal.scaffolderWorker.allowedActions`                      | `[]`                                   | Explicit allowlist of action IDs the worker may run. When empty, every action is rejected as non-retryable. |
| `temporal.scaffolderWorker.maxConcurrentActivityTaskExecutions` | `4`                                    | Maximum concurrent `executeScaffolderBlock` activities per Backstage process.                               |
| `temporal.scaffolderWorker.heartbeatIntervalMs`                 | `15000`                                | Interval in milliseconds between periodic Temporal heartbeats during step execution.                        |
| `temporal.scaffolderWorker.shutdownGraceTimeMs`                 | `30000`                                | Graceful shutdown timeout in milliseconds for in-flight activities when Backstage stops.                    |

## Built-in actions and custom extension point

The module ships built-in implementations of `fetch:template`, `publish:github`, and `catalog:register`, plus in-process fallback to Backstage's Actions Registry (`ActionsService`). None of them run unless their action ID is listed in `temporal.scaffolderWorker.allowedActions`.

Register organization-specific `TemplateAction` implementations through `temporalScaffolderWorkerActionsExtensionPoint`:

```ts
import { createBackendModule } from '@backstage/backend-plugin-api';
import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { temporalScaffolderWorkerActionsExtensionPoint } from '@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker';

export const myCustomWorkerActions = createBackendModule({
  pluginId: 'temporal',
  moduleId: 'custom-scaffolder-actions',
  register(reg) {
    reg.registerInit({
      deps: {
        workerActions: temporalScaffolderWorkerActionsExtensionPoint,
      },
      async init({ workerActions }) {
        workerActions.addActions(
          createTemplateAction({
            id: 'acme:inspect-workspace',
            handler: async ctx => {
              ctx.output('status', 'ok');
            },
          }),
        );
      },
    });
  },
});
```

Add `acme:inspect-workspace` to `temporal.scaffolderWorker.allowedActions` so templates may invoke it.

## Opting a `TemporalTemplate` into in-process execution

Set `spec.scaffolderExecution: in-process` and `spec.activityTaskQueue` matching `temporal.scaffolderWorker.taskQueue`:

```yaml
apiVersion: temporal.io/v1alpha1
kind: TemporalTemplate
metadata:
  name: prod-service-request
spec:
  owner: group:default/platform-team
  type: service
  taskQueue: platform-approvals
  scaffolderExecution: in-process
  activityTaskQueue: backstage-scaffolder-worker
  parameters:
    - title: Service details
      required: [name, repoUrl]
      properties:
        name:
          type: string
        repoUrl:
          type: string
  do:
    - createRepo:
        scaffolder:
          steps:
            - id: fetch
              action: fetch:template
              input:
                url: ./skeleton
                values:
                  name: ${{ parameters.name }}
            - id: publish
              action: publish:github
              input:
                repoUrl: ${{ parameters.repoUrl }}
          output:
            repoUrl: ${{ steps.publish.output.remoteUrl }}
```

Templates that opt into `in-process` emit no hidden `internal-only` execution templates and require no external `runScaffolderTemplate` worker or `backend.auth.externalAccess` static token.

## Security and trust boundaries

- **Namespace write privilege**: The worker verifies `templateRef`, `blockId`, `blockHash`, `workflowType`, `namespace`, and `spec.parameters` JSON Schema before executing any step. The block hash prevents a running workflow from silently executing mutated steps, but it does not prevent an actor with write access to the Temporal namespace from starting a workflow that invokes a registered block directly with valid parameters. Treat write access to the configured Temporal namespace as equivalent to invoking any allowlisted action under the Temporal plugin's service identity.
- **Service credentials only**: Steps receive `auth.getOwnServiceCredentials()` from `getInitiatorCredentials()`. `secrets.backstageToken` is never populated. Actions that require a human user's token are not supported. When `scaffolder.requireScmUserCredentials: true` is configured, SCM fetch and publish actions fail because no user token is supplied.
- **Actions Registry allowlist warning**: Every Actions Registry action listed in `allowedActions` runs with the Temporal plugin's service identity, which bypasses `PermissionPolicy`. Do not allowlist privileged write actions such as `temporal:start-workflow`, `temporal:signal-workflow`, or `temporal:update-workflow` unless you intend any workflow in the namespace to execute them as a service principal.

## Unsupported features and limitations

The following Scaffolder features are rejected during catalog validation for `scaffolderExecution: in-process` templates:

- Nunjucks filters (for example `${{ parameters.repoUrl | parseRepoUrl }}`) and custom filters registered on `scaffolderTemplatingExtensionPoint` (the worker module does not read Scaffolder's templating extension point).
- Step-level `if` conditions.
- Step-level `each` loops.
- Step-level `secrets` blocks and `${{ secrets.* }}` references.
- Bracket notation (`parameters['x']`, `steps['x']`) and arbitrary expressions; only single-pass dot paths `parameters.<path>` and `steps.<id>.output.<path>` are supported.

Runtime limitations:

- **Payload codecs and External Storage**: Namespaces configured with custom payload codecs or Temporal External Storage for activity inputs are not supported because the worker uses the default payload converter.
- **Heartbeat throttling window on hard crash**: Action checkpoints (`ctx.checkpoint`, used by `publish:github`) are persisted in Temporal activity heartbeat details. Because the Temporal SDK throttles outgoing heartbeats to the server, a hard crash (`SIGKILL` or OOM) right after a checkpoint completes can lose the final heartbeat before it reaches Temporal, causing a retry to re-run that checkpoint (for example attempting to create an already-created repository).
