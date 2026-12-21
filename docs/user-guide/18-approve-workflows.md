# 18. Approve or reject workflows from `/temporal-approvals`

English | [繁體中文](../zh-TW/user-guide/18-approve-workflows.md)

## Goal

Install the Approvals module, declare `spec.approval` on `TemporalWorkflow` or hybrid `TemporalTemplate` entities, and review and approve or reject pending workflows from `/temporal-approvals`.

## Prerequisites

- Install `@kwkevinchan/backstage-plugin-temporal-module-approvals` in `packages/app` (see [Task 4](04-install-optional-modules.md)).
- Register the Boolean Search Attribute used by `spec.approval.searchAttribute` (default `ApprovalPending`, type `Bool`) on your Temporal Namespace. Custom worker workflows must upsert it to `true` while awaiting approval and `false` once decided. Workflows transpiled from `TemporalTemplate` inject both updates automatically.
- If you assign per-run dynamic approvers (for example via `${{ parameters.approverGroup }}`), register a `KeywordList` Search Attribute on your Temporal Namespace (such as `ApprovalGroups`). Then set `temporal.searchAttributes.approvers: ApprovalGroups` in `app-config.yaml`.
- Grant approvers `temporal.workflow.list`, `temporal.workflow.read`, and `temporal.workflow.signal` or `temporal.workflow.update` (plus `temporal.workflow.query` if `summaryQuery` is configured).
- The development environment includes the `example-approval-workflow` entity in `examples/entities.yaml` (approvers `group:default/guests`, approve with the `approve` Update, reject with the `reject` Signal). Running `yarn workspace example-worker start` starts the `example-approval-…` run.
- Configure `temporal.connection.namespaces` in `app-config.yaml` if approvers need to switch between multiple Namespaces, and `temporal.searchAttributes.initiator` if using the **Initiated by me** filter.
- If you use hybrid `kind: TemporalTemplate` entities, configure `catalog.rules` to allow `TemporalTemplate`, `Template`, and `TemporalWorkflow`, and set `temporal.templates.enabled: true` in `app-config.yaml`. Prefer `spec.scaffolderExecution: in-process` with `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker` (no hidden execution templates). For templates still using the deprecated `external-task` mode, restrict hidden `internal-only` execution templates with `restrictInternalTemporalTemplates` first; see [Permissions](../reference/permissions.md#locking-internal-execution-templates), [permissionPolicy.snippet.ts](../../examples/temporal-template-approval/permissionPolicy.snippet.ts), and [Task 19](19-configure-rbac-with-keycloak.md).

## Steps

1. Declare `spec.approval` on a `TemporalWorkflow` entity (or let `kind: TemporalTemplate` derive it from a `listen.to.any` / `listen.to.all` step). List explicit Backstage `group:...` or `user:...` entity references in `approvers`. `spec.owner` identifies the workflow maintainer only and is never used as approvers:

   ```yaml
   spec:
     workflowType: prodServiceRequest
     messages:
       signals:
         - name: approve
           userField: approvedBy
           inputSchema:
             type: object
             properties:
               comment:
                 type: string
         - name: reject
           userField: rejectedBy
           inputSchema:
             type: object
             required: [reason]
             properties:
               reason:
                 type: string
     approval:
       searchAttribute: ApprovalPending
       approvers:
         - group:default/platform-approvers
       approve:
         kind: signal
         name: approve
       reject:
         kind: signal
         name: reject
   ```

   See [Catalog model](../catalog-model.md#temporaltemplate-hybrid-approval-templates) for full `TemporalTemplate` transpilation details and [`examples/temporal-template-approval/`](../../examples/temporal-template-approval/) for a runnable end-to-end example.

   To notify approvers when a run enters the waiting state, add a custom notification activity before the `listen` step. Send the same `approvers` list to the Backstage Notifications API (`@backstage/plugin-notifications`) or your team's chat channel.

2. Open **Approvals** (`/temporal-approvals`) from the Backstage sidebar (or select **View all** from `TemporalPendingApprovalsCard` on your Home page).

3. Use the top controls to switch Namespace when multiple `temporal.connection.namespaces` are configured. You can filter the queue by **All pending**, **Awaiting my approval**, or **Initiated by me** (requires `temporal.searchAttributes.initiator`). **Awaiting my approval** matches per-run `workflow.approvers` (from `temporal.searchAttributes.approvers`) against your signed-in `ownershipEntityRefs`. If the run has no per-run approvers, it falls back to static `spec.approval.approvers`.

<!-- screenshot-id: ug-18-approvals-list -->

![Approvals page filtered by Awaiting my approval. Number 2 marks Approvals in the sidebar; number 3 marks the All pending, Awaiting my approval, and Initiated by me filters; number 4 marks a pending row with its Review button.](../images/user-guide/ug-18-approvals-list.excalidraw.svg)

4. Select **Review** on a pending row to open the **ApprovalDrawer**:
   - The drawer shows the resolved **Approvers** and lazily loads `spec.approval.summaryQuery` (or falls back to the workflow's start input). If `temporal.codec.endpoint` is configured, it decodes encrypted payloads automatically.
   - Select **Approve** or **Reject**, fill in the schema-driven form fields, and select **Confirm Approve** or **Confirm Reject**. Any `userField` is pre-filled with your signed-in Backstage user ref and locked read-only.

<!-- screenshot-id: ug-18-approval-drawer -->

![ApprovalDrawer of the example approval workflow with Reject selected. Number 4 marks the Approvers, the Request summary from the start input, the Approve and Reject buttons, the Reason field, the read-only Rejected by field, and Confirm Reject.](../images/user-guide/ug-18-approval-drawer.excalidraw.svg)

## Result

- The plugin sends the configured Signal or Update through `/api/temporal`, checking Backstage permissions and writing an auditor record.
- Submitted runs are optimistically hidden from the pending table until Temporal updates the Search Attribute, and a toast confirms the decision.
- `userField` is recorded for **audit attribution only** (and only applies to object-argument handlers). Authorization of who may approve is always enforced by your Backstage Permission Policy.

## Troubleshooting

| Symptom                                                | Cause and fix                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drawer shows info banner instead of Approve/Reject     | Either the matched `TemporalWorkflow` entity has no `spec.approval` block, or `temporal.control.enabled` is `false`.                                                                                                                                                               |
| Warning banner listing a failed Search Attribute       | That `spec.approval.searchAttribute` is not registered on the Temporal Namespace; other valid attributes still render normally.                                                                                                                                                    |
| Pending list stops at 100 items with truncation notice | Each Search Attribute query fetches up to 100 running workflows (`LIST_PAGE_SIZE.max`); narrow by Namespace or resolve older pending runs.                                                                                                                                         |
| **Awaiting my approval** filter is empty               | Set explicit `group:...` or `user:...` entries in `spec.approval.approvers` (or `temporal.searchAttributes.approvers` on start); `spec.owner` is not matched.                                                                                                                      |
| **Initiated by me** filter is empty                    | Ensure `temporal.searchAttributes.initiator` is configured and workflows set that Search Attribute on start.                                                                                                                                                                       |
| Regular users can see or run Template 2+ in `/create`  | Migrate the `TemporalTemplate` to `spec.scaffolderExecution: in-process` (no Template 2+ emitted), or for deprecated `external-task` templates add a Permission Policy denying `catalogEntityReadPermission` on `temporal.io/internal-execution-template: 'true'` for human users. |

Previous: [17. Decode encrypted payloads with a Codec Server](17-configure-codec-server.md) | Next: [19. Configure Temporal approval roles with Keycloak and Backstage RBAC](19-configure-rbac-with-keycloak.md)
