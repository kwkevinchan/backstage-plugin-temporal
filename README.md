# Backstage plugin for Temporal

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal)
[![CI](https://github.com/kwkevinchan/backstage-plugin-temporal/actions/workflows/ci.yml/badge.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Backstage 1.56](https://img.shields.io/badge/Backstage-1.56-9BF0E1.svg)](https://backstage.io)

> **Unofficial.** This project is a community plugin. It is not affiliated with,
> endorsed by, or supported by Temporal Technologies, Inc. or the Backstage
> project. "Temporal" is used only to describe what the plugin connects to.

**Status: pre-release.** The fourteen published packages share one version. Until
`1.0.0`, minor versions may change the API.

The plugin shows [Temporal](https://temporal.io) workflows next to the catalog
entities that own them in [Backstage](https://backstage.io), and lets teams
operate them with Backstage permissions and auditor records.

![Workflow details page showing the header, step graph, and failed activity panel.](docs/images/details-graph.png)

## Features

- **Entity workflow lists**: A **Temporal** tab on catalog entities shows status, type, progress, and times ([Screens and features](docs/reference/screens-and-features.md#the-temporal-page)).
- **Step graph and failure inspection**: Interactive graph of activities, retries, timers, signals, updates, and child workflows ([Workflow details](docs/reference/screens-and-features.md#workflow-details)).
- **Timeline**: Queue wait, retry backoff, and execution bars on a zoomable time axis ([Workflow details](docs/reference/screens-and-features.md#workflow-details)).
- **Event Groups**: Nested frames for loops and multi-stage workflows on Temporal Server 1.32+ ([Event groups](docs/reference/screens-and-features.md#event-groups)).
- **Workflow controls**: Start, signal, update, query, cancel, terminate, pause, unpause, and rerun workflows, with custom actions ([Permissions and controls](docs/reference/permissions.md#workflow-controls)).
- **Schedules**: List, pause, unpause, and trigger Temporal Schedules from entity pages or the standalone page ([Schedules](docs/reference/screens-and-features.md#schedules)).
- **Catalog model and Temporal page**: `TemporalWorkflow` and hybrid `TemporalTemplate` entities plus a standalone `/temporal` page for workflows and cross-entity executions ([Catalog model](docs/catalog-model.md), [Configuration](docs/reference/configuration.md#workflow-entities)).
- **Browser-side Payload decoding (optional)**: Decode encrypted Temporal Payloads lazily in the browser through your team's Codec Server. The Backstage backend never receives decryption keys ([Codec Server](docs/user-guide/17-configure-codec-server.md)).
- **Approvals inbox (optional)**: Dedicated `/temporal-approvals` page and Home card to review and approve or reject workflows declaring `spec.approval` ([Approve workflows](docs/user-guide/18-approve-workflows.md)).
- **AI model and tool calls (optional, experimental)**: Inspect prompts, thinking, tool calls, and token usage for official Temporal AI integrations ([Model calls](docs/reference/screens-and-features.md#model-calls-and-tool-calls)).
- **YAML workflow definitions (optional)**: Side-by-side Serverless Workflow YAML and flow diagram with run overlay for Zigflow ([Workflow definitions](docs/reference/screens-and-features.md#workflow-definitions)).
- **Software Templates (optional)**: Scaffolder actions (`start`, `wait`, `signal`, `update`), `TemporalWorkflowPicker`, hybrid `TemporalTemplate` transpilation, and zero-config task redirect ([Templates](docs/reference/screens-and-features.md#templates-scaffolder)).
- **Large payloads in External Storage**: Show S3 references (`s3://bucket/key`, SHA-256) and optional console links without reading the bucket ([External Storage](docs/reference/configuration.md#large-payloads-external-storage)).
- **Permissions and audit**: Every read and operation checks Backstage permissions and writes an auditor record ([Permissions](docs/reference/permissions.md#permissions), [Security](docs/reference/security.md)).

## Terms

| Term                     | Meaning                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| Workflow Type            | The name of a workflow (for example `orderWorkflow`), representing one Workflow Definition. |
| Workflow Execution       | One execution of a Workflow Type: one row in a workflow list.                               |
| Workflow Run             | One segment of an execution that continues as new; each run has its own Run ID.             |
| Workflow Execution Chain | All runs of a workflow that continued as new, sharing one Workflow ID.                      |
| Task Queue               | The queue workers poll for tasks; used to match workflows to catalog entities.              |
| `TemporalWorkflow`       | A Backstage catalog entity representing one Workflow Type and its definition.               |

See the [Glossary](docs/glossary.md) ([繁體中文](docs/zh-TW/glossary.md)) for
all terms and [From Temporal concepts to the plugin](docs/concepts-to-plugin.md)
for how they map to screens.

## Packages

| Package                                                                                                                        | Side               | Install  | What it does                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| [`@kwkevinchan/backstage-plugin-temporal-backend`](plugins/temporal-backend)                                                   | Backend            | Required | Core REST API under `/api/temporal`, permission checks, and `TemporalWorkflow` / `TemporalTemplate` kinds.             |
| [`@kwkevinchan/backstage-plugin-temporal`](plugins/temporal)                                                                   | Frontend           | Required | Entity tab, workflow details, Temporal page, Codec Server client, and controls (legacy `.` and new `./alpha`).         |
| [`@kwkevinchan/backstage-plugin-temporal-common`](plugins/temporal-common)                                                     | Backend & frontend | Shared   | Permissions, API types, annotations, `TemporalWorkflow` helpers, and `TemporalTemplate` transpiler.                    |
| [`@kwkevinchan/backstage-plugin-temporal-node`](plugins/temporal-node)                                                         | Backend            | Shared   | `temporalServiceRef`, `TemporalPluginClient`, and backend extension points (auto-installed).                           |
| [`@kwkevinchan/backstage-plugin-temporal-react`](plugins/temporal-react)                                                       | Frontend           | Shared   | `temporalApiRef`, `temporalCodecApiRef`, legacy extension types, and frontend extension blueprints.                    |
| [`@kwkevinchan/backstage-plugin-temporal-module-approvals`](plugins/temporal-module-approvals)                                 | Frontend           | Optional | Standalone `/temporal-approvals` approval inbox, decision drawer, and pending approvals card.                          |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-llm`](plugins/temporal-backend-module-llm)                             | Backend            | Optional | Enriches graphs with model/tool call summaries and serves `.../llm-calls/:eventId` (exp.).                             |
| [`@kwkevinchan/backstage-plugin-temporal-module-llm`](plugins/temporal-module-llm)                                             | Frontend           | Optional | Model/tool call nodes, timeline badges, and the LLM drawer panel (experimental).                                       |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`](plugins/temporal-backend-module-zigflow)                     | Backend            | Optional | Reads Serverless Workflow YAML definitions for the Definition tab.                                                     |
| [`@kwkevinchan/backstage-plugin-temporal-module-zigflow`](plugins/temporal-module-zigflow)                                     | Frontend           | Optional | Definition tab showing YAML beside its flow diagram with run status overlay.                                           |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-actions`](plugins/temporal-backend-module-actions)                     | Backend            | Optional | Backstage actions registry actions (`temporal:*`) for AI assistants and MCP clients.                                   |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`](plugins/temporal-backend-module-scaffolder-worker) | Backend            | Optional | Runs opted-in `TemporalTemplate` `scaffolder:` blocks as activities inside the Backstage backend (no scaffolder task). |
| [`@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal`](plugins/scaffolder-backend-module-temporal)               | Backend            | Optional | Scaffolder actions to start, wait for, signal, and update workflows.                                                   |
| [`@kwkevinchan/backstage-plugin-scaffolder-module-temporal`](plugins/scaffolder-module-temporal)                               | Frontend           | Optional | `TemporalWorkflowPicker` form field and zero-config task auto-redirect for Software Templates.                         |

Development-only packages in `packages/` (`app`, `app-next`, `backend`,
`example-worker`) are never published. See [Public interfaces](docs/public-interfaces.md)
for entry points and module wiring.

## Compatibility

| Component       | Supported                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backstage       | **1.56.x** only (see `backstage.json`). Both frontend systems: legacy (`EntityPage.tsx`) and new (`./alpha`).                                                                                                                                                                                                                                                                                                                                                                                        |
| Temporal server | Tested with **1.32** (self-hosted, and the development server of the Temporal CLI 1.9).                                                                                                                                                                                                                                                                                                                                                                                                              |
| Temporal SDK    | The backend uses `@temporalio/client` **1.24** (`~1.24.0`): it takes the patches of 1.24, and a newer minor of the SDK comes with a new version of the plugin packages, once it is tested; a new major of it is a new major of the plugin packages. Large payloads: Temporal External Storage with the S3 driver (TypeScript SDK 1.21 or later, tested with 1.24; public preview). Event groups: server 1.32 and TypeScript SDK 1.23 or later (tested with 1.24 and 1.25; experimental in Temporal). |
| Node.js         | 22 or 24.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

The screens use `@backstage/ui` (the app must load
`import '@backstage/ui/css/styles.css'`). Light and dark themes follow the app
theme. The step graph uses [React Flow](https://reactflow.dev) (`@xyflow/react`)
and [dagre](https://github.com/dagrejs/dagre) (both MIT). The Zigflow module
parses YAML with [`yaml`](https://eemeli.org/yaml/) (ISC). `@rjsf/*` matches
Backstage 1.56's Scaffolder (`5.24.13`).

## Installation

> **Security.** Workflow mutation controls are on by default. Without a
> permission policy, every signed-in user can start, cancel, and terminate
> workflows. Configure a permission policy ([Permissions](docs/reference/permissions.md#permissions))
> or disable mutations with `temporal.control.enabled: false`
> ([Workflow controls](docs/reference/permissions.md#workflow-controls)).

### 1. Backend

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend
```

`packages/backend/src/index.ts`:

```ts
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
```

Add `temporal.connection` to `app-config.yaml` (see
[Configuration](docs/reference/configuration.md#configuration) for TLS, API
keys, mTLS, and Search Attributes):

```yaml
temporal:
  connection:
    address: ${TEMPORAL_ADDRESS}
    defaultNamespace: default
    namespaces:
      - default
  webUi:
    baseUrl: ${TEMPORAL_UI_URL}
```

### 2. Frontend

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
```

**New frontend system** (`packages/app/src/App.tsx`):

```ts
import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';

export default createApp({ features: [temporalPlugin /* ... */] });
```

**Legacy frontend system** (`App.tsx` and `EntityPage.tsx`):

```tsx
import {
  EntityTemporalContent,
  TemporalPage,
  isTemporalAvailable,
} from '@kwkevinchan/backstage-plugin-temporal';

// App.tsx
<Route path="/temporal" element={<TemporalPage />} />;

// EntityPage.tsx
<EntityLayout.Route path="/temporal" title="Temporal" if={isTemporalAvailable}>
  <EntityTemporalContent />
</EntityLayout.Route>;
```

For `TemporalWorkflow` entity pages and the sidebar in the legacy frontend
system, see
[Frontend wiring (legacy frontend system)](docs/reference/configuration.md#frontend-wiring-legacy-frontend-system).
For split catalog deployments, optional modules (LLM, Zigflow, Scaffolder,
Actions), and custom extensions, see
[Configuration](docs/reference/configuration.md),
[Permissions and controls](docs/reference/permissions.md), and
[Public interfaces](docs/public-interfaces.md).

## Documentation

Full guides and reference live in [`docs/`](docs/README.md) (also available in
[繁體中文](docs/zh-TW/README.md)):

| Document                                                     | Read it when                                                                                       |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| [Reference](docs/reference/README.md)                        | You need configuration keys, permissions, controls, security boundaries, or screen details.        |
| [Glossary](docs/glossary.md)                                 | You want the canonical term and definition for any Temporal, Backstage, plugin, or codebase term.  |
| [Temporal primer](docs/temporal-primer.md)                   | You are new to Temporal and want the core concepts first.                                          |
| [Concepts to plugin](docs/concepts-to-plugin.md)             | You want to map Temporal concepts to plugin screens and settings.                                  |
| [How it works](docs/how-it-works.md)                         | You want to trace a request from the browser to Temporal, including permissions and audit records. |
| [Architecture](docs/architecture.md)                         | You are choosing packages, writing a module or permission policy, or contributing.                 |
| [Code tour](docs/code-tour/README.md)                        | You want to read the codebase across 10 focused perspectives with `path#symbol` diagrams.          |
| [Plugin vs Temporal Web UI](docs/compared-to-temporal-ui.md) | You want to know when to use this plugin and when to open the Temporal Web UI.                     |
| [Catalog model](docs/catalog-model.md)                       | You want to know how workflows map to catalog entities and why executions are not entities.        |
| [Public interfaces](docs/public-interfaces.md)               | You are extending the plugin or calling it from another plugin or backend module.                  |
| [Observability](docs/observability.md)                       | You want the metric table or OpenTelemetry auto-instrumentation setup.                             |
| [Walkthrough](docs/walkthrough.md)                           | You want to run the example worker locally and try every screen and operation (~2 hours).          |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local development, tests, and pull
request checks. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

Copyright The backstage-plugin-temporal Authors.

Licensed under the [Apache License, Version 2.0](LICENSE).
