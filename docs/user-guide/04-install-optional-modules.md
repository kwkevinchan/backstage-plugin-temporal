# 4. Install optional modules: LLM, Zigflow, Scaffolder, Actions

English | [繁體中文](../zh-TW/user-guide/04-install-optional-modules.md)

## Goal

Install optional backend and frontend modules for AI model inspection, YAML definitions, Software Templates, or AI assistant actions.

## Prerequisites

- Complete [1. Install the backend and frontend](01-install-and-connect.md).
- Install matching release versions for each backend module and its companion frontend module.
- See [Packages](../../README.md#packages) and [Modules](../public-interfaces.md#modules) for the full package table.
- See [Glossary — Plugin terms](../glossary.md#plugin-terms) for plugin module terminology.

## Steps

1. **LLM model and tool call inspection (experimental)**: add the backend and frontend modules:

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

2. **Zigflow YAML definition tab**: add the backend and frontend modules:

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

3. **Scaffolder actions and workflow picker**: add the backend and frontend modules:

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

   Add `@kwkevinchan/backstage-plugin-scaffolder-module-temporal/alpha` in the new frontend system, or add `TemporalWorkflowPickerFieldExtension` under `ScaffolderFieldExtensions` in the legacy system.

4. **Actions registry (for AI assistants and MCP clients)**: install the module in the same backend as `temporal-backend`:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-actions
   ```

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-actions'),
   );
   ```

5. Restart the backend and frontend, then verify each optional feature appears.

## Result

- **LLM modules**: Official Temporal AI integration steps show model cards, dashed tool edges, and an **LLM** panel.
- **Zigflow modules**: `TemporalWorkflow` entities gain a **Definition** tab with side-by-side YAML and a flow diagram.
- **Scaffolder modules**: Templates gain four `temporal:workflow:*` actions and the `TemporalWorkflowPicker` field.
- **Actions module**: The Backstage actions registry exposes five `temporal:*` actions; write actions reject non-user service principals by default.

## Troubleshooting

| Symptom                                               | Cause and fix                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| LLM steps appear as plain Activity boxes              | Verify both the backend and frontend LLM modules are installed and registered.                          |
| **Definition** tab says definitions are unavailable   | Install `temporal-backend-module-zigflow` in the same backend as `temporal-backend`.                    |
| Remote YAML definition is rejected                    | Check that `temporal.definitions.allow` includes the host and path prefix.                              |
| MCP client receives `NotAllowedError` on write action | Service writes are off by default; use a user token or set `temporal.actions.allowServiceWrites: true`. |

Previous: [3. Configure permissions and enable controls](03-configure-permissions-and-controls.md) | Next: [5. Screen tour: where the plugin appears](05-screen-tour.md)
