# 4. Install optional modules: Approvals, LLM, Zigflow, Scaffolder, Actions

English | [繁體中文](../zh-TW/user-guide/04-install-optional-modules.md)

## Goal

Install optional backend and frontend modules for workflow approvals, AI model inspection, YAML definitions, Software Templates, or AI assistant actions.

## Prerequisites

- Complete [1. Install the backend and frontend](01-install-and-connect.md).
- Install matching release versions for each backend module and its companion frontend module.
- See [Packages](../../README.md#packages) and [Modules](../public-interfaces.md#modules) for the full package table.
- See [Glossary — Plugin terms](../glossary.md#plugin-terms) for plugin module terminology.

## Steps

1. **Approvals inbox (`/temporal-approvals`)**: add the frontend module (no extra backend module required):

   ```sh
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-approvals
   ```

   Add `@kwkevinchan/backstage-plugin-temporal-module-approvals/alpha` in the new frontend system, or mount `<Route path="/temporal-approvals" element={<TemporalApprovalsPage />} />` and a sidebar item (plus optional `TemporalPendingApprovalsCard` on Home) in the legacy frontend system. See [Task 18](18-approve-workflows.md) for `spec.approval` and Search Attribute setup.

2. **LLM model and tool call inspection (experimental)**: add the backend and frontend modules:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-llm
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-llm
   ```

   Register the backend module in `packages/backend/src/index.ts`:

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-llm'),
   );
   ```

   Add `@kwkevinchan/backstage-plugin-temporal-module-llm/alpha` in the new frontend system, or pass `temporalLlmStepExtension` via `stepExtensions` in the legacy frontend system.

3. **Zigflow YAML definition tab**: add the backend and frontend modules:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-zigflow
   ```

   Register the backend module and configure `temporal.definitions.allow` in `app-config.yaml`:

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow'),
   );
   ```

   ```yaml
   temporal:
     definitions:
       allow:
         - host: github.com
           paths:
             - /my-org/workflows/
   ```

   Add `@kwkevinchan/backstage-plugin-temporal-module-zigflow/alpha` in the new frontend system, or mount `EntityTemporalDefinitionContent` on `TemporalWorkflow` pages in the legacy system.

4. **Scaffolder actions, workflow picker, and task auto-redirect**: add the backend and frontend modules:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-scaffolder-module-temporal
   ```

   Register the backend module in the backend that runs Scaffolder:

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal'),
   );
   ```

   Add `@kwkevinchan/backstage-plugin-scaffolder-module-temporal/alpha` in the new frontend system (which also enables zero-config auto-redirect to Temporal runs), or add `TemporalWorkflowPickerFieldExtension` under `ScaffolderFieldExtensions` and `TemplateOutputsComponent={TemporalTemplateOutputs}` in the legacy system.

5. **Actions registry (for AI assistants and MCP clients)**: install the module in the same backend as `temporal-backend`:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-actions
   ```

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-actions'),
   );
   ```

6. Restart the backend and frontend, then verify each optional feature appears.

## Result

- **Approvals module**: Adds the `/temporal-approvals` sidebar page, decision drawer, and optional `TemporalPendingApprovalsCard`.
- **LLM modules**: Official Temporal AI integration steps show model cards, dashed tool edges, and an **LLM** panel.
- **Zigflow modules**: `TemporalWorkflow` entities gain a **Definition** tab with side-by-side YAML and a flow diagram.
- **Scaffolder modules**: Templates gain four `temporal:workflow:*` actions, `TemporalWorkflowPicker`, and zero-config task auto-redirect.
- **Actions module**: The Backstage actions registry exposes five `temporal:*` actions; write actions reject non-user service principals by default.

## Troubleshooting

| Symptom                                               | Cause and fix                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| LLM steps appear as plain Activity boxes              | Verify both the backend and frontend LLM modules are installed and registered.                          |
| **Definition** tab says definitions are unavailable   | Install `temporal-backend-module-zigflow` in the same backend as `temporal-backend`.                    |
| Remote YAML definition is rejected                    | Check that `temporal.definitions.allow` includes the host and path prefix.                              |
| MCP client receives `NotAllowedError` on write action | Service writes are off by default; use a user token or set `temporal.actions.allowServiceWrites: true`. |

Previous: [3. Configure permissions and enable controls](03-configure-permissions-and-controls.md) | Next: [5. Screen tour: where the plugin appears](05-screen-tour.md)
