# 3. Configure permissions and enable controls

English | [繁體中文](../zh-TW/user-guide/03-configure-permissions-and-controls.md)

## Goal

Configure Backstage permission policies and `temporal.control` options to control who can view workflows and run write operations.

## Prerequisites

- Complete [1. Install the backend and frontend](01-install-and-connect.md).
- Enable the Backstage permission framework with a custom permission policy instead of the allow-all policy.
- See [Permissions](../reference/permissions.md#permissions) and [Workflow controls](../reference/permissions.md#workflow-controls) for all 10 permissions and conditions.
- See [Glossary — permissions: read, list](../glossary.md#permissions-read-list) for permission scope terms.

## Steps

1. Set `temporal.control.enabled` to `false` in `app-config.yaml` for a read-only setup without mutation routes or buttons:

   ```yaml
   temporal:
     control:
       enabled: false
   ```

2. To allow write operations with Signal and Update allowlists, configure `temporal.control`:

   ```yaml
   temporal:
     control:
       enabled: true
       allowedSignals:
         - approve
         - comment
       allowedUpdates:
         - setPriority
   ```

3. Enable Pause and Unpause on Temporal Server 1.30 or later if `frontend.WorkflowPauseEnabled` is enabled:

   ```yaml
   temporal:
     control:
       pauseEnabled: true
   ```

4. Add `@kwkevinchan/backstage-plugin-temporal-common` to your backend package to import permission constants:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-common
   ```

5. Return `ALLOW`, `DENY`, or conditional decisions in your permission policy. The following policy lists only Workflows in the `default` Namespace and lets only entity owners cancel or terminate:

   ```ts
   import {
     catalogConditions,
     createCatalogConditionalDecision,
   } from '@backstage/plugin-catalog-backend/alpha';
   import {
     AuthorizeResult,
     PolicyDecision,
     isPermission,
   } from '@backstage/plugin-permission-common';
   import {
     PermissionPolicy,
     PolicyQuery,
     PolicyQueryUser,
   } from '@backstage/plugin-permission-node';
   import {
     temporalWorkflowCancelPermission,
     temporalWorkflowListPermission,
     temporalWorkflowTerminatePermission,
   } from '@kwkevinchan/backstage-plugin-temporal-common';
   import {
     createTemporalWorkflowConditionalDecision,
     temporalWorkflowConditions,
   } from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';

   export class TemporalPermissionPolicy implements PermissionPolicy {
     async handle(
       request: PolicyQuery,
       user?: PolicyQueryUser,
     ): Promise<PolicyDecision> {
       if (isPermission(request.permission, temporalWorkflowListPermission)) {
         return createTemporalWorkflowConditionalDecision(
           request.permission,
           temporalWorkflowConditions.inNamespace({ namespaces: ['default'] }),
         );
       }

       if (
         isPermission(
           request.permission,
           temporalWorkflowTerminatePermission,
         ) ||
         isPermission(request.permission, temporalWorkflowCancelPermission)
       ) {
         // Owners are whoever the catalog entity says: restrict who can
         // register or edit catalog entities.
         return createCatalogConditionalDecision(
           request.permission,
           catalogConditions.isEntityOwner({
             claims: user?.info.ownershipEntityRefs ?? [],
           }),
         );
       }

       return { result: AuthorizeResult.ALLOW };
     }
   }
   ```

6. The `temporal.workflow.list` permission uses the `temporal-workflow` resource type. Use `temporalWorkflowConditions` (such as `inNamespace`) on it to limit the visible Namespaces or Task Queues. In the policy above, the first `if` block does this.

7. Use catalog conditions (such as `isEntityOwner`) on `temporal.workflow.read` and operation permissions (`catalog-entity` resource).

8. Restart the backend, sign in with read-only and operator accounts, and verify visible buttons match the policy.

<!-- screenshot-id: ug-03-controls-permissions -->

![Details page of a running approvalWorkflow. Number 8 and the orange outline mark the Pause, Signal…, Update…, Cancel, Terminate, and Query… buttons.](../images/user-guide/ug-03-controls-permissions.excalidraw.svg)

## Result

- When `temporal.control.enabled` is `false`, mutation routes return HTTP 404 and write buttons hide, while **Query…** stays available.
- Unauthorized users cannot run restricted operations, and every operation and Query writes a Backstage auditor event.
- Conditions on `temporal.workflow.list` translate directly into Temporal Visibility query filters.

## Troubleshooting

| Symptom                                      | Cause and fix                                                                                         |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Every signed-in user can cancel or terminate | Replace the allow-all policy; `allowedSignals` does not block Cancel or Terminate.                    |
| Operation route returns HTTP 403             | Write routes check read permission first; allow both `entityRef` and `matchedEntityRef` if different. |
| **Pause** or **Unpause** button is hidden    | Set `temporal.control.pauseEnabled: true` and grant `temporal.workflow.pause`.                        |
| **Pause** returns HTTP 501                   | Verify Temporal Server is 1.30 or later with `frontend.WorkflowPauseEnabled` enabled.                 |

Previous: [2. Map workflows to catalog entities](02-map-workflows-to-entities.md) | Next: [4. Install optional modules: LLM, Zigflow, Scaffolder, Actions](04-install-optional-modules.md)
