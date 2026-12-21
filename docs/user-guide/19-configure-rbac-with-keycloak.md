# 19. Configure Temporal approval roles with Keycloak and Backstage RBAC

English | [繁體中文](../zh-TW/user-guide/19-configure-rbac-with-keycloak.md)

## Goal

Connect Keycloak Groups to Backstage RBAC Roles to control who can start, list, or approve Temporal workflows without custom TypeScript policy code. You can also lock hidden `TemporalTemplate` execution templates.

## Prerequisites

- `@kwkevinchan/backstage-plugin-temporal-backend` and `@kwkevinchan/backstage-plugin-temporal` installed (see [Task 1](01-install-and-connect.md)).
- A Keycloak realm managing your users and groups (for example `developers` and `platform-approvers`).
- Backstage Keycloak org ingestion (`@backstage-community/plugin-catalog-backend-module-keycloak`) and Backstage RBAC (`@backstage-community/plugin-rbac-backend`) installed in your Backstage backend.
- See [Permissions](../reference/permissions.md) for all Temporal permission names and [Task 18](18-approve-workflows.md) for `/temporal-approvals`.

## Steps

1. **Create Groups in Keycloak**:
   In your Keycloak realm (for example `my-company`), create two Groups and assign members:

   - `developers` (engineers who may view workflows and submit requests)
   - `platform-approvers` (approvers who may review `/temporal-approvals` and send Approve/Reject signals or updates)

2. **Sync Keycloak Users and Groups into the Backstage Catalog** (`app-config.yaml`):

   ```yaml
   catalog:
     providers:
       keycloakOrg:
         default:
           baseUrl: https://keycloak.example.com/auth
           loginRealm: my-company
           realm: my-company
           clientId: ${KEYCLOAK_CLIENT_ID}
           clientSecret: ${KEYCLOAK_CLIENT_SECRET}
   ```

   When an approver signs in, their Backstage identity (`ownershipEntityRefs`) automatically includes both their user ref (`user:default/alice`) and synced group refs (`group:default/platform-approvers`).

3. **Bind Keycloak Groups to Backstage RBAC Roles and Temporal permissions** (`rbac-policy.csv`, or via the Backstage RBAC UI):

   ```csv
   # Map synced Keycloak Groups to Backstage RBAC Roles
   g, group:default/developers, role:default/temporal-developer
   g, group:default/platform-approvers, role:default/temporal-approver

   # Developers: view workflows and start from templates (cannot approve or terminate)
   p, role:default/temporal-developer, temporal.workflow.read, read, allow
   p, role:default/temporal-developer, temporal.workflow.start, create, allow

   # Approvers: list /temporal-approvals, read summaries, and submit Approve/Reject
   p, role:default/temporal-approver, temporal.workflow.list, read, allow
   p, role:default/temporal-approver, temporal.workflow.read, read, allow
   p, role:default/temporal-approver, temporal.workflow.query, read, allow
   p, role:default/temporal-approver, temporal.workflow.signal, update, allow
   p, role:default/temporal-approver, temporal.workflow.update, update, allow
   ```

4. **Grant filtered `catalog.entity.read` (locking `Template 2+`) before enabling `temporal.templates.enabled: true`**:
   Backstage RBAC is **default-deny**. Every human role that browses the Catalog or opens `/temporal-approvals` (including `temporal-developer` and `temporal-approver`) needs `catalog.entity.read`. Add a condition excluding `temporal.io/internal-execution-template: 'true'`. Use the named `permissionMapping` entry (`name: catalog.entity.read`, `action: read`) and do **not** use a bare `- read` action. Otherwise, Temporal's `temporal.workflow.read` and `temporal.workflow.query` (which also use `catalog-entity` with `read`) gain unintended access:

   ```yaml
   # Apply this conditional policy to EVERY human role that reads the catalog
   # (both role:default/temporal-developer and role:default/temporal-approver).
   result: CONDITIONAL
   roleEntityRef: role:default/temporal-developer
   pluginId: catalog
   resourceType: catalog-entity
   permissionMapping:
     - name: catalog.entity.read
       action: read
   conditions:
     not:
       rule: HAS_ANNOTATION
       resourceType: catalog-entity
       params:
         annotation: temporal.io/internal-execution-template
         value: 'true'
   ---
   result: CONDITIONAL
   roleEntityRef: role:default/temporal-approver
   pluginId: catalog
   resourceType: catalog-entity
   permissionMapping:
     - name: catalog.entity.read
       action: read
   conditions:
     not:
       rule: HAS_ANNOTATION
       resourceType: catalog-entity
       params:
         annotation: temporal.io/internal-execution-template
         value: 'true'
   ```

   _(If you use a custom TypeScript `PermissionPolicy` instead of the RBAC plugin, call `restrictInternalTemporalTemplates(request, user)` from `@kwkevinchan/backstage-plugin-temporal-backend/alpha`. See [Permissions](../reference/permissions.md#locking-internal-execution-templates).)_

5. Enable hybrid `TemporalTemplate` processing in `app-config.yaml` once the policy is active:

   ```yaml
   temporal:
     templates:
       enabled: true
   ```

## Result

- Members of Keycloak's `developers` group can view workflows and start requests in `/create`. For templates using the deprecated `external-task` mode, they cannot see or run hidden `internal-only` execution templates (templates opting into `spec.scaffolderExecution: in-process` emit no hidden templates at all). Developers cannot send Approve/Reject signals.
- Members of Keycloak's `platform-approvers` group can read `TemporalWorkflow` catalog entities, open `/temporal-approvals`, and approve or reject pending workflows. They still cannot bypass workflows via `Template 2+`.
- Service principals (such as an external Temporal Worker using a `backend.auth.externalAccess` token in deprecated `external-task` mode) bypass `PermissionPolicy`. `ServerPermissionClient` authorizes them directly (subject to any token `accessRestrictions`), so they can still execute `Template 2+`. When migrating to `spec.scaffolderExecution: in-process`, no static `externalAccess` token is required.

## Troubleshooting

| Symptom                                                   | Cause and fix                                                                                                                                                                    |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approver sees 403 or empty list on `/temporal-approvals`  | Verify `group:default/platform-approvers` synced from Keycloak and that `role:default/temporal-approver` has both `temporal.workflow.list` and the `catalog.entity.read` policy. |
| Approve/Reject buttons are disabled in the drawer         | Ensure `role:default/temporal-approver` grants `temporal.workflow.signal` or `temporal.workflow.update` matching `spec.approval`, and `temporal.control.enabled` is not `false`. |
| Developers still see `Template 2+` in `/create`           | Check that no role grants unrestricted `catalog.entity.read` (`allow` without the `HAS_ANNOTATION` exclusion) to human users.                                                    |
| Catalog reports `TemporalTemplate processing is disabled` | Set `temporal.templates.enabled: true` in `app-config.yaml` after activating your RBAC conditional policy or `restrictInternalTemporalTemplates`.                                |

Previous: [18. Approve or reject workflows from `/temporal-approvals`](18-approve-workflows.md) | Back to [User guide](README.md)
