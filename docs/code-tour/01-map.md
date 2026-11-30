# Code tour 1: Package map

English | [繁體中文](../zh-TW/code-tour/01-map.md)

- **Covered paths**: `yarn.config.cjs`, `.dependency-cruiser.cjs`, `plugins/*/src/index.ts`, `plugins/*/src/alpha.ts`, `plugins/temporal-backend/src/plugin.ts`, `packages/backend/src/index.ts`, `packages/app-next/src/App.tsx`
- **Reference commit**: `d5bb43e`
- **Reading depth**: `structure`

## Question

Where does each of the 10 packages start, and who may import whom?

## Summary

The repository publishes 10 packages arranged in three layers: shared libraries,
core plugins, and optional modules. Three foundation libraries
(`temporal-common`, `temporal-node`, `temporal-react`) hold every shared type,
service reference, and extension blueprint. The core backend and frontend
plugins wire their own internals and depend only on those libraries. Optional
modules depend on the shared libraries rather than on `temporal-backend`,
keeping plugin boundaries clean. Two automated checks (`yarn constraints` and
`yarn lint:deps`) enforce these dependency directions on every pull request.

## Narrative

A platform engineer adds one line to the Backstage backend to install the
Temporal plugin. Backstage loads the default export, which is a feature loader
rather than a single plugin. That loader registers three pieces at once: the
catalog processor for the `TemporalWorkflow` kind, the shared access service
factory, and the Temporal backend plugin itself. Because the access service
factory depends only on Backstage core services and `temporalServiceRef`, any
optional module can start before the core plugin finishes initializing. During
initialization, the core plugin builds repositories and services, checks
control flags, registers permissions, and mounts HTTP routes behind a fallback
error handler.

## Diagram

![Package layers and backend startup flow](../images/code-tour-01-map.excalidraw.svg)

## Step-by-step

1. **Install the backend package.**
   - **What**: The Backstage backend calls `backend.add()` on `@kwkevinchan/backstage-plugin-temporal-backend`.
   - **Why**: One call installs the plugin, its catalog kind, and its shared access service together.
   - **Where**: `packages/backend/src/index.ts`
2. **Load all three backend features.**
   - **What**: The default feature loader returns `[temporalPlugin, temporalAccessServiceFactory, catalogModuleTemporalWorkflowKind]`.
   - **Why**: Callers do not have to wire three separate backend imports manually.
   - **Where**: `plugins/temporal-backend/src/index.ts#temporalPlugin`
3. **Register the `TemporalWorkflow` catalog kind.**
   - **What**: The catalog module attaches `TemporalWorkflowEntityProcessor` to Backstage's catalog processing extension point.
   - **Why**: Catalog ingestion validates `TemporalWorkflow` entities against their JSON schema on load.
   - **Where**: `plugins/temporal-backend/src/catalog/module.ts#catalogModuleTemporalWorkflowKind`
4. **Provide the shared access service.**
   - **What**: `temporalAccessServiceFactory` constructs `DefaultTemporalAccessService` for `temporalAccessServiceRef`.
   - **Why**: Modules such as Zigflow can authorize requests through `temporal-node/alpha` without importing `temporal-backend`.
   - **Where**: `plugins/temporal-backend/src/access/temporalAccessServiceFactory.ts#temporalAccessServiceFactory` and `plugins/temporal-node/src/alpha.ts#temporalAccessServiceRef`
5. **Register the control extension point.**
   - **What**: `temporalPlugin` registers `temporalControlExtensionPoint` during `register()` and validates custom action IDs.
   - **Why**: External backend modules can add custom workflow actions before routes are mounted.
   - **Where**: `plugins/temporal-backend/src/plugin.ts#temporalPlugin` and `plugins/temporal-node/src/alpha.ts#temporalControlExtensionPoint`
6. **Construct layers and mount routers.**
   - **What**: `temporalPlugin` creates metrics, registers `temporalPermissions`, wires repositories and services, mounts `createRouter`, and conditionally mounts `createControlRouter`.
   - **Why**: All dependency wiring stays inside one composition root with no DI container.
   - **Where**: `plugins/temporal-backend/src/plugin.ts#temporalPlugin`, `plugins/temporal-backend/src/routes/router.ts#createRouter`, and `plugins/temporal-backend/src/routes/controlRoutes.ts#createControlRouter`
7. **Guard plugin routes with a fallback error handler.**
   - **What**: The plugin mounts `unexpectedErrorHandler` as the final middleware on its own router.
   - **Why**: Unhandled 5xx errors return fixed text (preserving status or defaulting to HTTP 500) without affecting sibling modules.
   - **Where**: `plugins/temporal-backend/src/routes/unexpectedErrors.ts#unexpectedErrorHandler`

### Entry points of the 10 packages

| Package                              | Role                                                     | Entry points                                                                                                                                                              |
| ------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal-common`                    | Shared types, permissions, paths                         | `plugins/temporal-common/src/index.ts`, `plugins/temporal-common/src/alpha.ts`                                                                                            |
| `temporal-node`                      | Shared Temporal connection, HTTP client, alpha contracts | `plugins/temporal-node/src/index.ts#temporalServiceRef`, `plugins/temporal-node/src/alpha.ts#temporalAccessServiceRef`                                                    |
| `temporal-react`                     | Frontend API ref and NFS blueprints                      | `plugins/temporal-react/src/index.ts#temporalApiRef`, `plugins/temporal-react/src/alpha.ts#TemporalWorkflowActionBlueprint`                                               |
| `temporal-backend`                   | Core backend plugin and catalog kind                     | `plugins/temporal-backend/src/index.ts#temporalPlugin`, `plugins/temporal-backend/src/alpha.ts#temporalWorkflowPermissionRules`                                           |
| `temporal`                           | Core frontend plugin and shared UI subpath               | `plugins/temporal/src/index.ts#temporalPlugin`, `plugins/temporal/src/alpha.tsx#TemporalControlActionBlueprint`, `plugins/temporal/src/ui.ts#GraphCanvas`                 |
| `temporal-backend-module-zigflow`    | YAML definition backend module                           | `plugins/temporal-backend-module-zigflow/src/module.ts#temporalModuleZigflow`                                                                                             |
| `temporal-backend-module-actions`    | Backstage actions registry module                        | `plugins/temporal-backend-module-actions/src/module.ts#temporalActionsModule`                                                                                             |
| `scaffolder-backend-module-temporal` | Scaffolder backend actions (4 actions)                   | `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`                                                                                       |
| `temporal-module-zigflow`            | YAML definition frontend tab                             | `plugins/temporal-module-zigflow/src/plugin.ts#EntityTemporalDefinitionContent`, `plugins/temporal-module-zigflow/src/alpha.tsx#temporalDefinitionContent`                |
| `scaffolder-module-temporal`         | Scaffolder workflow picker field                         | `plugins/scaffolder-module-temporal/src/index.ts#TemporalWorkflowPickerFieldExtension`, `plugins/scaffolder-module-temporal/src/alpha.ts#temporalWorkflowPickerFormField` |

## Rules

| Rule                                                                                                                                                             | Guarding test                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package dependency directions follow the three-layer graph; backend modules never depend on `temporal-backend`; published packages only use `@temporalio/client` | `yarn.config.cjs#constraints` (`yarn constraints`)                                                                                                                                              |
| 13 internal layer rules hold: `services/` never imports Express or runtime `repositories/`; pure frontend files never import React or `@xyflow`                  | `.dependency-cruiser.cjs` (`yarn lint:deps`)                                                                                                                                                    |
| Cross-plugin imports stay inside shared library packages                                                                                                         | `yarn lint:all` (`@backstage/no-mixed-plugin-imports`)                                                                                                                                          |
| `temporal-backend/alpha` exports rules and factory without loading `plugin.ts` or routes                                                                         | `plugins/temporal-backend/src/entryPoints.test.ts`                                                                                                                                              |
| `temporal-node` and `temporal-react` export stable service refs and data ref IDs                                                                                 | `plugins/temporal-node/src/entryPoints.test.ts`, `plugins/temporal-react/src/entryPoints.test.ts`                                                                                               |
| Feature loader mounts read routes, mounts control routes unless disabled, registers `TemporalWorkflow`, and supports overriding `temporalAccessServiceRef`       | `plugins/temporal-backend/src/featureLoader.test.ts`                                                                                                                                            |
| Frontend legacy and New Frontend System entry points expose expected extensions                                                                                  | `plugins/temporal/src/publicApi.test.tsx`, `plugins/temporal/src/alpha.test.tsx`, `plugins/temporal-module-zigflow/src/alpha.test.tsx`, `plugins/scaffolder-module-temporal/src/alpha.test.tsx` |

## Related

- [Glossary](../glossary.md)
- [Code tour 2: Read request](02-read-request.md)
- [Code tour 9: Optional modules](09-modules.md)
- [Code tour 10: Tests and CI](10-tests-and-ci.md)
