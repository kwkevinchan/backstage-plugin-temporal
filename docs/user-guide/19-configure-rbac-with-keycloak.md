# 19. Configure Temporal approval roles with Keycloak and Backstage RBAC

English | [繁體中文](../zh-TW/user-guide/19-configure-rbac-with-keycloak.md)

## Goal

Connect Keycloak Groups to Backstage RBAC Roles so administrators can control who may start, list, or approve Temporal workflows — and lock hidden `TemporalTemplate` execution templates — without writing custom TypeScript policy code.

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

4. **Lock hidden `TemporalTemplate` execution templates (`Template 2+`) before enabling `temporal.templates.enabled: true`**:
   In your RBAC conditional policy (or RBAC UI condition editor), exclude entities annotated with `temporal.io/internal-execution-template: 'true'` from `catalog.entity.read` for human user roles:

   ```yaml
   result: CONDITIONAL
   roleEntityRef: role:default/temporal-developer
   pluginId: catalog
   resourceType: catalog-entity
   permissionMapping:
     - read
   conditions:
     not:
       rule: HAS_ANNOTATION
       resourceType: catalog-entity
       params:
         annotation: temporal.io/internal-execution-template
         value: 'true'
   ```

   _(If you use a custom TypeScript `PermissionPolicy` instead of the RBAC plugin, call `restrictInternalTemporalTemplates(request, user)` from `@kwkevinchan/backstage-plugin-temporal-backend/alpha` instead; see [Permissions](../reference/permissions.md#locking-internal-execution-templates).)_

5. Enable hybrid `TemporalTemplate` processing in `app-config.yaml` once the policy is active:

   ```yaml
   temporal:
     templates:
       enabled: true
   ```

## Result

- Members of Keycloak's `developers` group can view workflows and start requests in `/create`, cannot see or run hidden `internal-only` execution templates, and cannot send Approve/Reject signals.
- Members of Keycloak's `platform-approvers` group can open `/temporal-approvals` and approve or reject pending workflows.
- Temporal Workers calling Backstage with an external service token (`!user`) remain authorized to execute `Template 2+`.

## Troubleshooting

| Symptom                                                   | Cause and fix                                                                                                                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approver sees 403 on `/temporal-approvals`                | Verify the user's Keycloak group synced to Backstage (`group:default/platform-approvers`) and that the role grants `temporal.workflow.list`.                      |
| Approve/Reject buttons are disabled in the drawer         | Ensure the approver role grants `temporal.workflow.signal` or `temporal.workflow.update` matching `spec.approval`, and `temporal.control.enabled` is not `false`. |
| Developers still see `Template 2+` in `/create`           | Confirm the `HAS_ANNOTATION` conditional policy applies to every human role (including `temporal-approver` if approvers should not bypass workflows).             |
| Catalog reports `TemporalTemplate processing is disabled` | Set `temporal.templates.enabled: true` in `app-config.yaml` after activating your RBAC conditional policy or `restrictInternalTemporalTemplates`.                 |

Previous: [18. Approve or reject workflows from `/temporal-approvals`](18-approve-workflows.md) | Back to [User guide](README.md)
