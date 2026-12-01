# Backstage plugin for Temporal

> **Unofficial.** This project is a community plugin. It is not affiliated with,
> endorsed by, or supported by Temporal Technologies, Inc. or the Backstage
> project. "Temporal" is used only to describe what the plugin connects to.

**Status: pre-release.** The first release will be `0.1.0`. The ten
published packages always have the same version. Until `1.0.0`, minor
versions may change the API.

The plugin shows [Temporal](https://temporal.io) workflows next to the catalog
entities that own them in [Backstage](https://backstage.io), and lets people
operate them from there, with every operation checked by the Backstage
permission framework and recorded with the auditor.

## Documentation

This README is the reference. The guides in [`docs/`](docs/README.md) explain how
the plugin works and why: a Temporal primer, how a request travels from the
browser to Temporal, the architecture, a comparison with the Temporal Web UI,
a walkthrough with the example worker,
[how workflows map to the catalog](docs/catalog-model.md), the
[public interfaces](docs/public-interfaces.md) for integrators: every entry
point, extension point, route, permission and setting other code can rely on,
and [observability](docs/observability.md) (metrics and tracing). They are also
available in Traditional Chinese ([繁體中文](docs/zh-TW/README.md)).

## Terms

The plugin uses the Temporal terms:

| Term                     | Meaning                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Workflow Type            | The name of a workflow, for example `orderWorkflow`. It stands for one Workflow Definition (the workflow code). |
| Workflow Execution       | One execution of a workflow type: one row of a workflow list.                                                   |
| Workflow Run             | One part of a workflow execution that continues as new. Each run has its own Run ID.                            |
| Workflow Execution Chain | The runs of a workflow that continued as new, oldest first. They share the Workflow ID.                         |

A `TemporalWorkflow` catalog entity stands for one workflow type and its
workflow definition. See the [Glossary](docs/glossary.md)
([繁體中文](docs/zh-TW/glossary.md)) for the full list of Temporal, Backstage,
plugin, and codebase terms.

## Features

- **Workflow executions of an entity.** A **Temporal** tab on catalog
  entities lists their workflow executions with workflow type, status, times
  and the progress of each one (steps done, the current step or the
  failure).
- **Step graph.** The details page of a run is built around a graph of its
  steps: activities with their attempts, timers, signals, updates, child
  workflows and the wait the run is in. Selecting a step opens a panel with
  its input, output, error, attempts and events.
- **Timeline.** The same steps on a time axis: how long each step waited for
  a worker and how long it ran, retries, timers and waits, signals and
  updates. Bars of a running workflow grow until now; the chart zooms.
- **Workflow definitions (separate packages).** For workflows written in
  YAML (CNCF Serverless Workflow DSL 1.0, as
  [Zigflow](https://github.com/zigflow/zigflow) runs it),
  `@kwkevinchan/backstage-plugin-temporal-module-zigflow` adds a **Definition** tab
  to `TemporalWorkflow` entities: the YAML next to its graph, with a run laid
  over it (see [Workflow definitions](#workflow-definitions)).
- **Large payloads in External Storage.** Payloads that workers store in
  S3 with Temporal External Storage (the `ExternalStorage` of the Temporal
  SDKs and its S3 driver) are shown by where they are stored
  (`s3://bucket/key` and the SHA-256, with copy buttons, and an optional
  link to your S3 console). The plugin never reads the bucket (see
  [Large payloads](#large-payloads-external-storage)).
- **Workflow controls.** Start, signal, update, query, cancel, terminate and
  rerun workflows, and add your own actions.
- **Workflow types in the catalog.** A `TemporalWorkflow` catalog kind for
  one workflow type and its definition, and a **Temporal** page with two
  tabs: **Workflows**, the `TemporalWorkflow` entities with the numbers of
  their runs, and **Executions**, every workflow execution of a namespace
  (see [The Temporal page](#the-temporal-page)).
- **Templates.** Scaffolder actions to start a workflow, wait for it and
  send it a signal or an update, and a form field to pick a workflow (see
  [Templates](#templates-scaffolder)).
- **Permissions.** Every read and every operation goes through the
  Backstage permission framework and is recorded with the auditor (see
  [Permissions](#permissions)).
- **Model calls and tool calls** (experimental shape). Workflows that use
  the official Temporal AI integrations (Vercel AI SDK, OpenAI Agents SDK)
  show each model call as a box with the model, tokens, duration and number
  of tools; the tool calls it asked for hang off it. Its panel shows the
  input, the thinking, the output, the tool calls and the usage. Nothing to
  turn on and nothing to change in the worker (see
  [Model calls and tool calls](#model-calls-and-tool-calls)).

| Workflows of an entity                                                                                                                                                                                          | Step graph and step panel                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| ![The Temporal tab of an entity: a table of workflow executions with status, workflow ID, run ID, type, progress, start time and duration.](docs/images/entity-tab.png)                                         | ![The details page of a failed payment run: header, step graph and the chargeCard error in the step panel.](docs/images/details-graph.png) |
| **Event Groups**                                                                                                                                                                                                | **Timeline**                                                                                                                               |
| ![A step graph with a loop of three stacked child groups; in round 2 a hint signal group with notify sits inside the round frame, under the main steps.](docs/images/event-groups.png)                          | ![The Timeline tab with group rows and the Expand groups and Collapse groups buttons.](docs/images/timeline.png)                           |
| **Model calls**                                                                                                                                                                                                 | **LLM panel**                                                                                                                              |
| ![A step graph of a Vercel AI SDK model-call run: fake-reasoner boxes with token counts, and tool calls (search, glossary, read_file) linked beside them.](docs/images/llm-graph.png)                           | ![The LLM panel of a model call: input, expanded thinking, output, tool calls and token usage.](docs/images/llm-panel.png)                 |
| **Large payloads (External Storage)**                                                                                                                                                                           | **Workflow controls**                                                                                                                      |
| ![The step panel for buildReport: output stored in External Storage, with size, s3:// location, SHA-256, copy buttons and an Open link. The graph of the run is on the left.](docs/images/external-storage.png) | ![The Terminate dialog on a running deployment workflow.](docs/images/controls.png)                                                        |

## Packages

| Package                                                                                                          | Role                   | Install in        | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@kwkevinchan/backstage-plugin-temporal-common`](plugins/temporal-common)                                       | common-library         | Backend and app   | Shared definitions: permissions, HTTP API types and paths, catalog annotation constants, and `TemporalWorkflow` entity helpers (`.`); experimental types and internal helpers shared by packages of this plugin (`./alpha`). Installed automatically by the other packages; declare it in your own `package.json` when your code imports it directly (for example in a permission policy).                                                                                                                     |
| [`@kwkevinchan/backstage-plugin-temporal-node`](plugins/temporal-node)                                           | node-library           | Backstage backend | Node library for backend modules and plugins: the shared Temporal client service (`temporalServiceRef`), `TemporalPluginClient` (`.`), `temporalAccessServiceRef`, `temporalHistoryStepsServiceRef`, `temporalControlExtensionPoint`, `temporalGraphExtensionPoint`, `temporalWorkflowPermissionResourceRef`, `inCondition`, and `quote` (`./alpha`). Installed automatically by the backend plugin and backend modules; declare it in your own `package.json` when your own backend code imports it directly. |
| [`@kwkevinchan/backstage-plugin-temporal-react`](plugins/temporal-react)                                         | web-library            | Backstage app     | Web library for frontend modules and plugins: `temporalApiRef`, `TemporalApi`, and the legacy extension definition and prop types including `TemporalStepExtensionDef` (`.`), plus the five workflow/schedule/step extension blueprints (`./alpha`). Installed automatically by the frontend plugin and frontend modules; declare it in your own `package.json` when your own frontend code imports it directly.                                                                                               |
| [`@kwkevinchan/backstage-plugin-temporal-backend`](plugins/temporal-backend)                                     | backend-plugin         | Backstage backend | The core. REST API under `/api/temporal` that reads and operates workflows, the permission checks, the `TemporalWorkflow` catalog kind, and the permission rules and conditions for permission policies (`./alpha`).                                                                                                                                                                                                                                                                                           |
| [`@kwkevinchan/backstage-plugin-temporal`](plugins/temporal)                                                     | frontend-plugin        | Backstage app     | Entity tab, workflow details, Temporal page and the buttons of the operations. Legacy entry point; `./alpha` for the new frontend system with `TemporalControlActionBlueprint`; `./ui` for companion packages. Needs the backend.                                                                                                                                                                                                                                                                              |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-llm`](plugins/temporal-backend-module-llm)               | backend-plugin-module  | Backstage backend | Enriches workflow graphs with model and tool call summaries and serves `GET .../llm-calls/:eventId` for the official Temporal AI integrations (optional, experimental). Needs the backend plugin.                                                                                                                                                                                                                                                                                                              |
| [`@kwkevinchan/backstage-plugin-temporal-module-llm`](plugins/temporal-module-llm)                               | frontend-plugin-module | Backstage app     | Model call and tool call nodes, timeline badges, and LLM panel on the workflow graph (optional, experimental). Needs the frontend plugin and the backend module above.                                                                                                                                                                                                                                                                                                                                         |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`](plugins/temporal-backend-module-zigflow)       | backend-plugin-module  | Backstage backend | Reads the definition files for the Definition tab (optional, with the module below). Needs the backend plugin.                                                                                                                                                                                                                                                                                                                                                                                                 |
| [`@kwkevinchan/backstage-plugin-temporal-module-zigflow`](plugins/temporal-module-zigflow)                       | frontend-plugin-module | Backstage app     | Definition tab for workflows written in YAML and run by Zigflow (optional). Needs the frontend plugin and the backend module above.                                                                                                                                                                                                                                                                                                                                                                            |
| [`@kwkevinchan/backstage-plugin-temporal-backend-module-actions`](plugins/temporal-backend-module-actions)       | backend-plugin-module  | Backstage backend | Actions registry actions: list and read workflows, start them, send signals and updates, for AI assistants and MCP clients                                                                                                                                                                                                                                                                                                                                                                                     |
| [`@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal`](plugins/scaffolder-backend-module-temporal) | backend-plugin-module  | Backstage backend | Scaffolder actions: start a workflow, wait for it, send a signal, send an update (optional). Calls a reachable Temporal backend plugin.                                                                                                                                                                                                                                                                                                                                                                        |
| [`@kwkevinchan/backstage-plugin-scaffolder-module-temporal`](plugins/scaffolder-module-temporal)                 | frontend-plugin-module | Backstage app     | Scaffolder form field `TemporalWorkflowPicker` (optional). Needs the frontend plugin.                                                                                                                                                                                                                                                                                                                                                                                                                          |

Which ones to install:

- **Everyone:** the backend plugin in the backend and the frontend plugin in
  the app. One `backend.add()` brings the read routes, the operations that
  change workflows (on by default, see
  [Workflow controls](#workflow-controls)) and the `TemporalWorkflow` kind.
  The frontend shows the buttons of the operations unless
  `temporal.control.enabled` is false.
- **Backend only:** the backend plugin works without the frontend: other
  backend plugins and modules call Temporal through its shared client
  (`temporalServiceRef`), and the API serves any client that has Backstage
  credentials. The frontend plugin does not work without the backend plugin:
  its pages show an error that says the backend does not serve the Temporal
  plugin and names `@kwkevinchan/backstage-plugin-temporal-backend` (when
  the backend cannot be reached at all, the error of the request).
- **With workflows written in YAML for Zigflow:** the two Zigflow modules
  (frontend and backend) for the Definition tab. Without the backend module
  the tab says that it is missing.
- **With LLM agents using the official Temporal AI integrations:** the two LLM
  modules (`temporal-backend-module-llm` and `temporal-module-llm`) for model
  and tool call nodes and the LLM panel (experimental).
- **With AI assistants or MCP clients:** the actions module
  (`temporal-backend-module-actions`). Install it in the same backend as the
  Temporal backend plugin.
- **With templates:** the Scaffolder modules. The backend module may run in
  another backend than the Temporal plugin; it calls the plugin over HTTP.
- **With large payloads in External Storage:** nothing more; the backend
  reads the references in the history and needs no access to the bucket.

The catalog module of the backend package is skipped when the backend has no
catalog plugin; a split deployment adds `catalogModuleTemporalWorkflowKind` to
the backend that runs the catalog.

Plugins and app modules that add buttons, tabs, or step renderers to the
workflow page, or call the Temporal backend from the frontend, use
`@kwkevinchan/backstage-plugin-temporal-react` (`.` for `temporalApiRef` and
legacy types, `./alpha` for the five workflow/schedule/step blueprints;
`TemporalControlActionBlueprint` stays in
`@kwkevinchan/backstage-plugin-temporal/alpha`). Backend modules use
`@kwkevinchan/backstage-plugin-temporal-node` (`.` and `./alpha`), and
permission policies use `@kwkevinchan/backstage-plugin-temporal-common` and
`@kwkevinchan/backstage-plugin-temporal-backend/alpha`.

Development-only packages (never published): `packages/app` (legacy frontend
system), `packages/app-next` (new frontend system), `packages/backend` and
`packages/example-worker`.

## Compatibility

| Component       | Supported                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backstage       | **1.56.x** only (see `backstage.json`). Both frontend systems: legacy (`EntityPage.tsx`) and new (`./alpha`).                                                                                                                                                                                                                                                                                                                                                                                        |
| Temporal server | Tested with **1.32** (self-hosted, and the development server of the Temporal CLI 1.9).                                                                                                                                                                                                                                                                                                                                                                                                              |
| Temporal SDK    | The backend uses `@temporalio/client` **1.24** (`~1.24.0`): it takes the patches of 1.24, and a newer minor of the SDK comes with a new version of the plugin packages, once it is tested; a new major of it is a new major of the plugin packages. Large payloads: Temporal External Storage with the S3 driver (TypeScript SDK 1.21 or later, tested with 1.24; public preview). Event groups: server 1.32 and TypeScript SDK 1.23 or later (tested with 1.24 and 1.25; experimental in Temporal). |
| Node.js         | 22 or 24.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

The screens use the Backstage design system `@backstage/ui`; the app must
load its styles (`import '@backstage/ui/css/styles.css'`, as apps created for
1.56 do). Light and dark themes follow the app theme. The step graph uses
[React Flow](https://reactflow.dev) (`@xyflow/react`) with the
[dagre](https://github.com/dagrejs/dagre) layout, both MIT licensed; the
timeline is drawn with plain HTML and CSS.
The Zigflow backend module parses YAML with [`yaml`](https://eemeli.org/yaml/) (ISC).
The frontend uses `@rjsf/core`, `@rjsf/utils` and `@rjsf/validator-ajv8` at
the exact version that Backstage 1.56's Scaffolder uses (5.24.13), so an app
with the Scaffolder has one copy of them.

## Observability

The plugin records a small set of low-cardinality metrics through Backstage's
`metricsServiceRef` (from `@backstage/backend-plugin-api/alpha`). It does not
create its own trace spans. See [Observability](docs/observability.md) for the
metric table, how to enable OpenTelemetry auto-instrumentation at the app
layer, and what happens if the host does not register the metrics service.

This plugin supports Backstage **1.56.x** only.
`@backstage/backend-defaults` `createBackend()` registers
`metricsServiceFactory`. A host that does not register that factory can still
start the plugin; the custom metrics are then not recorded.

## Installation

> **Security.** The operations that change workflows are on by default.
> Without a permission policy (the allow-all policy), every signed-in user
> may start, cancel and terminate workflows. `temporal.control.allowedSignals`
> and `allowedUpdates` only limit the names of signals and updates; they do
> not stop cancel or terminate. Restrict the operations with a permission
> policy (see [Permissions](#permissions)) or turn them off with
> `temporal.control.enabled: false` (see
> [Workflow controls](#workflow-controls)).

### Backend

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend
```

`packages/backend/src/index.ts`:

```ts
// The plugin, the operations that change workflows and the TemporalWorkflow
// kind of the catalog.
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
```

The backend plugin needs the catalog and the permission framework. It only
uses `@temporalio/client` (no worker code runs inside Backstage). Add at
least `temporal.connection` to your app config (see
[Configuration](#configuration)), and allow the kind in the catalog rules if
you use `TemporalWorkflow` entities (see
[Workflow entities](#workflow-entities)).

The default export is a feature loader. To leave a part out, add the
features one by one instead:

```ts
import {
  catalogModuleTemporalWorkflowKind,
  temporalPlugin,
} from '@kwkevinchan/backstage-plugin-temporal-backend';
import {
  temporalAccessServiceFactory,
  temporalHistoryStepsServiceFactory,
} from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';

backend.add(temporalPlugin);
// Needed with temporalPlugin: the default access checks and history step
// reader. A backend with its own factory for temporalAccessServiceRef or
// temporalHistoryStepsServiceRef adds that one instead.
backend.add(temporalAccessServiceFactory);
backend.add(temporalHistoryStepsServiceFactory);
// The TemporalWorkflow kind, in the backend that runs the catalog.
backend.add(catalogModuleTemporalWorkflowKind);
```

### Frontend, new frontend system

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
```

Add the plugin to your app features, or let feature discovery find it:

```ts
import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';

export default createApp({ features: [temporalPlugin /* ... */] });
```

This adds a **Temporal** tab to entities of any kind that have Temporal
annotations, to `TemporalWorkflow` entities and to entities that depend on
them; a summary card on the overview of `TemporalWorkflow` entities; a card
with the workflow entities on the overview of entities that depend on them;
and the **Temporal** page on `/temporal`. The page has a title and an icon,
so the app lists it in the sidebar with the nav items it discovers from pages
(`navItems` of `NavContentBlueprint`).

The buttons of the operations (Signal, Update, Cancel, Terminate, Rerun,
Start workflow, and Pause, Resume and Run now on schedules) are extensions
of the plugin; they show nothing when `temporal.control.enabled` is false.

### Frontend, legacy frontend system

```sh
yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
```

`EntityPage.tsx`:

```tsx
import {
  EntityTemporalContent,
  isTemporalAvailable,
} from '@kwkevinchan/backstage-plugin-temporal';

<EntityLayout.Route path="/temporal" title="Temporal" if={isTemporalAvailable}>
  <EntityTemporalContent />
</EntityLayout.Route>;
```

Add the route to the entity page of every kind that can carry the
annotations; the plugin does not depend on the entity kind.

For `TemporalWorkflow` entities, add a page to the `EntitySwitch`:

```tsx
import {
  EntityTemporalRelatedWorkflowsCard,
  EntityTemporalWorkflowSummaryCard,
  getDependsOnTemporalWorkflowRefs,
  isTemporalWorkflowEntity,
} from '@kwkevinchan/backstage-plugin-temporal';

const temporalWorkflowPage = (
  <EntityLayout>
    <EntityLayout.Route path="/" title="Overview">
      <Grid container spacing={3}>
        <Grid item md={6} xs={12}>
          <EntityAboutCard />
        </Grid>
        <Grid item md={6} xs={12}>
          <EntityTemporalWorkflowSummaryCard />
        </Grid>
      </Grid>
    </EntityLayout.Route>
    <EntityLayout.Route path="/temporal" title="Temporal">
      <EntityTemporalContent />
    </EntityLayout.Route>
  </EntityLayout>
);

<EntitySwitch>
  <EntitySwitch.Case
    if={isTemporalWorkflowEntity}
    children={temporalWorkflowPage}
  />
  {/* ... */}
</EntitySwitch>;
```

`EntityTemporalRelatedWorkflowsCard` lists the workflow entities of a
component (use it with
`if={e => getDependsOnTemporalWorkflowRefs(e).length > 0}`).

The Temporal page (`App.tsx` and the sidebar in `Root.tsx`):

```tsx
import { TemporalPage } from '@kwkevinchan/backstage-plugin-temporal';
import AccountTreeIcon from '@material-ui/icons/AccountTree';

<Route path="/temporal" element={<TemporalPage />} />;

<SidebarItem icon={AccountTreeIcon} to="temporal" text="Temporal" />;
```

`EntityTemporalContent` and `TemporalPage` show the buttons of the
operations by themselves, first in the action bar and above the lists; the
`workflowActions`, `workflowListActions` and `scheduleActions` props add
yours after them.

## The Temporal page

The **Temporal** page (`/temporal`) has two tabs. The tab is in the URL
(`?tab=executions`); without it the page opens on **Workflows**.

- **Workflows** lists the `TemporalWorkflow` entities of the catalog, by
  name, 25 to a page. A row shows the workflow (title and description), its
  owner and system, the numbers below, the latest run, the mean duration of
  the last 50 runs and the last failure of the last 7 days; a click opens
  the entity. Lifecycle, namespace and task queue, the entities that use
  the workflow (`dependencyOf`) and tags are optional columns (**Columns**).
  The filters are owner, system, lifecycle and name; the owner is **My
  teams** by default, the groups of the signed-in user (all owners for a
  user of no group). The rows come from the catalog; entities whose
  workflows the user may not read (`temporal.workflow.read` on the entity,
  as on the entity tab) are left out and their runs are not counted.
- **Executions** is the list of every workflow execution of the default
  namespace, with the schedules (`temporal.workflow.list`).

The numbers `Running / Completed / Failed`, such as `3 / 120 / 2`:

| Number    | Counts                                                                              |
| --------- | ----------------------------------------------------------------------------------- |
| Running   | Every run of the workflow that is running now, however old.                         |
| Completed | Runs that completed in the last 7 days.                                             |
| Failed    | Runs that failed, timed out or were terminated in the last 7 days (red when not 0). |

They are approximate: Temporal's visibility store is eventually consistent,
and the backend keeps the numbers for 60 seconds. The page says how old they
are. The latest run and the mean duration come from the 50 most recent runs;
runs that continued as new are left out, as in the run lists.

The tab reads Temporal one page at a time: the numbers of a page come in one
request to the backend (`POST /api/temporal/workflow-types/overview`, at most
25 entities). For each entity the backend makes at most three visibility calls
(50 to 75 calls for an uncached page of 25 rows):
one count grouped by status, one list of the 50 most recent runs, and, only when
the failures of the 7 days are not among those runs, one list of the last
failure. A server that cannot group (before Temporal 1.22) refuses the grouped
count, and three counts without grouping follow: at most six calls. At most 4
of these calls are in flight in a namespace, and at most
`temporal.overview.maxVisibilityCallsPerSecond` (default `5`) calls start per
second in a namespace, for all users together on each backend process. The
calls wait in a queue, the one with the earliest deadline first, so the rows
of the request that came first are served first. The 15 seconds of a list
deadline are counted from the start of the row, and the queue time is part of
them; a call that has started also has its own 15 seconds, so a row can take
up to about 30 seconds. At the default rate an uncached page of 25 rows needs
10 to 15 seconds to load (50 to 75 calls at 5 per second). Rows whose calls do
not start within 15 seconds show `Temporal did not answer in time`, although
no call to Temporal was made for them; the backend writes one warning for
each request that has such rows. The result is kept for 60 seconds by
namespace and visibility query; the permission is checked on every request.
Concurrency, the rate limit and the cache are per backend process, so `N`
replicas can start up to `N × maxVisibilityCallsPerSecond` calls per second.
Temporal limits visibility calls by itself: `frontend.namespaceRPS.visibility`
defaults to 10 per second for each frontend instance and namespace (burst
ratio `frontend.namespaceBurstRatio.visibility` is 1), and
`frontend.globalNamespaceRPS.visibility`, when set, is a limit for the whole
cluster that replaces the per-instance one. Keep the sum of all callers of the
namespace under it: lower `temporal.overview.maxVisibilityCallsPerSecond` in
proportion to the number of replicas, or raise the Temporal settings. When Temporal
rate limits the backend (`RESOURCE_EXHAUSTED`), the rows it refused show `—`
with the reason and a retry button, the page says so, and nothing is retried on
its own. Sorting by the latest run needs the numbers of every row, so it is
offered for 50 workflows or fewer (two requests, up to 100 to 150 calls when
uncached).

## Workflow details

The details page of a run shows, from top to bottom:

- a header: the workflow ID and the run ID, with the actions on the right
  (controls, your own actions, the link to the Temporal UI, a refresh
  button and, for running workflows, **Auto refresh**). Below a line, the
  fields in a grid: status, where the run is now (what it waits for, or the
  step it failed at), the run of the execution chain (`Run 2 of 3`, with
  links to the run before and after and an explanation of continue-as-new),
  workflow type, duration and start time. Running workflows reload every
  ten seconds while the tab is in front. The step graph is fetched when the
  run changed (new events, another status or run, or a change in its pending
  activities; a heartbeat alone does not count) and at least once a minute.
  The **Auto refresh** switch turns this off. The **Raw** events are the
  exception: they are loaded when opened and again when you press **Refresh**
  or finish an action (or the page moves to another run), not by the
  automatic reload.
- the step graph: one box per step and arrows between them, each ending in a
  small arrowhead of the arrow's color. Colors follow
  the status, running steps pulse, waiting steps are dashed, retried
  activities show their attempt (`×3`), and a child workflow links to its own
  details. Arrows take the color of the kind of step they lead to, the same
  hues as the boxes but strong enough to read against the background; start,
  end and wait stay gray. The moving arrow into a running step and the dashed
  arrow of a tool call keep their own colors. The graph can be zoomed, panned
  and fitted to the view. Selecting a step opens a panel with its input,
  output, error, attempts and events.
- tabs: **Steps** (a table of the steps), **Timeline** (see below),
  **Events** (grouped by step, or the raw history), **Details** (the summary table, failure, pending activities,
  search attributes and memo), and one tab per workflow section.

### Timeline

The **Timeline** tab draws the steps of the run on a time axis, one row per
step, oldest first, with offsets from the start of the run (`+1m 30s`):

- activities and child workflows: a light bar for the time the step waited
  for a worker (scheduled to started; for a retried activity this includes
  the earlier attempts and the retry backoff) and a solid bar for the time it
  ran (started to closed). The label counts retries (`2 retries`).
- colors follow the status like the graph: failed and timed-out steps are
  red. Timers and waits are dashed; signals, updates and the end of the run
  are points.
- the first row is the whole run. For a running workflow, open steps reach
  to now (a vertical line) and grow while the page refreshes.
- the steps of an event group sit under a row with the group's bar; groups
  can be expanded and collapsed one at a time, or all at once (**Expand
  groups**, **Collapse groups**). See [Event groups](#event-groups).
- drag across the chart to zoom in to that range; Ctrl (or ⌘) + scroll
  zooms around the pointer, Shift + scroll pans, and **Whole run** zooms
  out. Hovering a bar shows its times, durations and attempts; pressing it
  opens the same step panel as the graph.

The backend builds the steps from the history (`GET .../graph`):

| Step           | Events                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------- |
| Activity       | `ActivityTask*` by scheduled event ID, with the current attempt of pending activities         |
| Timer          | `TimerStarted`, `TimerFired`, `TimerCanceled`                                                 |
| Signal         | `WorkflowExecutionSignaled`; signals sent by the workflow: `SignalExternalWorkflowExecution*` |
| Update         | `WorkflowExecutionUpdate*` by update ID (admitted, accepted, completed, rejected)             |
| Child workflow | `StartChildWorkflowExecution*` and `ChildWorkflowExecution*` by initiated event ID            |
| Marker         | `MarkerRecorded` (for example local activities)                                               |
| Start and end  | `WorkflowExecutionStarted` and the closing event, including continue-as-new                   |

Workflow task events are internal steps, hidden unless a workflow task
failed (the grouped event view can show them). A step B follows a step A when
B started after A ended (by event ID); steps whose time ranges overlap, like
activities scheduled together, become parallel branches. A running workflow
with nothing open gets a **Waiting** step. Its text comes from a search
attribute whose name ends with `Pending` and whose value is true, for example
`ApprovalPending` gives "Waiting for approval"; without one it says "Waiting
for an external event (signal or update)", since the history does not tell
which signal or update handler the workflow waits for.

Limits: Temporal records only the last attempt of an activity and the
failure of the attempt before it, so earlier attempts are not listed.
Updates rejected by a validator are not written to the history. The backend
reads at most 5000 events per run for the graph and for the records of model
calls (`GET .../llm-calls/:eventId`); the graph of a longer history shows its
start and says so. The backend does not cache these histories: every request
reads them again. To bound that load, use Backstage's rate limit for the
Temporal plugin only:

```yaml
backend:
  rateLimit:
    global: false
    plugin:
      temporal:
        window: 1m
        incomingRequestLimit: 300 # an example: choose it for your traffic
```

Do not set `backend.rateLimit: true`: that limits the whole Backstage backend
with the defaults, 5 requests per minute for each IP address. The same
defaults apply to `plugin.temporal` for a value you leave out
(`window: 1m`, `incomingRequestLimit: 5`), which is too low for the pages of
this plugin, so set both. The limit applies to every route of the Temporal
plugin, not only to these two. It counts the requests of one IP address in
the window, not the reads that run at the same time. Requests from
`127.0.0.1` and `::1` are not counted (`ipAllowList`).

The details page always shows one run: its address has the run ID
(`…/namespaces/:namespace/workflows/:workflowId/runs/:runId`) and it stays on
that run. A run that continued as new says so, with a link to the run it
continued as. A closed run that is not the latest of its workflow ID says
so, with a link to the runs of the ID (read with your permissions, so only
runs you may see count). A signal refused because the run continued as
new links to the run it continued as; an operation that finds no run reloads
the page. An address with only the workflow ID
(`…/namespaces/:namespace/workflows/:workflowId`, for example a link to a
child workflow that has not started yet) opens the run list of the ID: with
one run, that run opens in its place; with several, they are listed, the
latest first. In the entity tab, the list has only the runs that are the
entity's workflows (not their child workflows).

Workflow lists keep their filters, page and page size in the URL
(`?status=Running&page=2&pageSize=50`), so the browser's back button and the
**← Workflow executions** link of the details page return to the same page, at the
same scroll position. Temporal's page tokens are kept in the browser's
session storage; when they are gone (another tab), the list opens on the
first page and says so.

The details page keeps its tab and selected step in the URL
(`?tab=timeline&step=activity-11`), so a link to it opens the same view.
A tab or step the run does not have is ignored.

Workflow lists start with the status, then the workflow ID, the run ID, the
workflow type and the progress; the task queue, start time, duration and
entity follow where the list has them. **Show all runs** also lists the earlier runs of workflows that
continued as new; without it each execution chain shows its latest run.
A page size from the URL that is not one of the offered sizes
(`?pageSize=5`) is added to the **Per page** choices.

Workflow lists show a progress column (done steps and the current step or
failure). It is loaded for the rows on screen only, with at most four
requests at a time; the backend reads at most 1000 events per run for it and
keeps the progress of closed runs in memory.

<a id="llm-steps"></a>

## Model calls and tool calls

> **Experimental.** The shape of the data changes before the first stable release. Install `@kwkevinchan/backstage-plugin-temporal-backend-module-llm` in the backend and `@kwkevinchan/backstage-plugin-temporal-module-llm` in the app.

LLM agents call a model, run the tools it asks for, and call it again. When
both LLM modules are installed, the backend module recognizes these steps in
the history with built-in adapters of the official Temporal AI integrations: a
step an adapter recognizes is shown as a model call (messages, tool calls,
tokens), any other step as a plain step. The worker does not change for the
plugin.

Built-in adapters:

| Adapter (`framework`) | Integration                                                        | Model calls                                                   | Tool calls                                                                                        |
| --------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `vercel-ai-sdk`       | `@temporalio/vercel-ai-sdk` 1.0 (with `ai` 7)                      | Activities `invokeModel`, `invokeModelStreaming`              | MCP tools (`<server>-callTool`) by their tool call ID; tools defined in the workflow by inference |
| `openai-agents`       | `@temporalio/openai-agents` 1.24 (with `@openai/agents-core` 0.14) | Activities `invokeModelActivity`, `invokeModelStreamActivity` | `activityAsTool` tools by inference                                                               |

Embedding calls (`invokeEmbeddingModel`) have no messages and stay plain
steps. A step is taken for a model call only when its input and result have
the shape of the integration, since anyone can give an activity these names.

What the plugin shows:

- the graph draws a model call as a larger box with the model, the input and
  output tokens, the duration and the number of tools. Its title is the step's
  summary (the `summary` option of the integrations, for example
  `languageModel.summary` or `modelParams.summary`), else the model. The tool calls it asked for are
  smaller boxes with the tool name, joined to it by dashed arrows, so an
  agent loop reads as model call, tools, model call. Retries of a tool show
  on its box.
- selecting a model call opens the LLM panel: **Input** (system
  instructions and messages as a chat, long texts collapsed; at most 50,000
  characters of a text and 200 messages, parts of a message or tool calls
  are put on the page, with a note and a copy button for the rest),
  **Thinking** (collapsed), **Output**, **Tool calls** (name, arguments, response,
  status, and a button to the step of the tool), **Usage** (input, output,
  reasoning, cached and cache write tokens, duration) and **Details** (the
  response ID, the call parameters such as the temperature, and the tool
  definitions sent to the model). The header names the model, the finish
  reason and the framework (`vercel-ai-sdk` or `openai-agents`). Every
  section has a copy button; **Raw JSON** shows the input and result the
  record was read from.
  A tool step links back to its model call.
- the **Timeline** marks model and tool calls.

Tool calls are linked to the model call that asked for them in two ways. A
step that records the tool call ID (MCP tools of the Vercel AI SDK) is
linked to the model call whose output has that ID. Other steps are matched
by inference: a step scheduled after the model call ended and before the
next model call of the agent (the one whose input answers the tool call),
with the tool's name (ignoring case and separators, so `search_docs` runs
as `searchDocs`), preferring the one with the same arguments. Inferred links
are marked with a link icon (**Inferred link** in its tooltip and in the step
panel). Two calls of one tool with the same arguments
in parallel cannot be told apart; they are paired in the order the steps
were scheduled.

The graph and the timeline show names and numbers the backend module reads from
the payloads of a model call: the framework, the model, the token counts
(input, output, reasoning, cached), the finish reason, the names and tool
call IDs of the tools it asked for, and the type of an error. Once the two
LLM modules are installed, no further setting is needed: whoever may read a
workflow sees it wherever the history has model calls. The
messages, the thinking and tool arguments and results come from the full
record of the call, with the same permission
(`GET .../llm-calls/:eventId`).

Known limits:

- a payload codec (for example encryption) encodes the inputs and results:
  the backend cannot read them, and the model calls are plain steps.
- tool links of tools that record no tool call ID are inferred (above).
  The backend infers links for at most 500 such tool requests in one model
  call and 2000 in one run. When one model call asks for more than 500, or
  the run has more than 2000, it infers none of them for the whole run: the
  tool steps are plain steps.
- the backend does not read payloads in External Storage. A model call
  whose result is stored there is drawn without its model and tokens, and
  its panel says where the record is. When only the input is stored there,
  the graph lacks what only the input has: the model of an OpenAI Agents
  call, and the end of the inference window, which then is the next model
  call. The panel has no input.
- a tool step that records no tool call ID is matched to its model call by
  the tool name and the arguments (above). When the arguments of the tool
  step are stored in External Storage, they cannot be compared: the match
  falls back to the name alone, the first step of that name, so when one
  tool is called several times the links may be wrong.
- only the TypeScript integrations were checked against recorded histories.
  The streamed calls show their result; the stream itself
  (`__temporal_workflow_stream_publish` signals) stays a list of signals.
- the provider is not in the history of either integration, so it is not
  shown.

## Event groups

> **Experimental.** Event Groups are an experimental feature of Temporal
> and may change; so may the data below. Nothing needs to be turned on.

A workflow can put the commands it sends (activities, timers, child
workflows, local activities) into
[event groups](https://github.com/temporalio/sdk-typescript/blob/main/packages/workflow/src/event-groups.ts),
for example one group for a loop and one for each of its rounds. Temporal
records the groups of each command on its event (`eventGroupMarkers`), and
the Temporal Web UI filters the history by them. The backend reads them
into the graph (`GET .../graph`); the worker does not change for the
plugin.

This needs Temporal server 1.32 or later and an SDK that writes Event
Groups (TypeScript SDK 1.23 or later). With older versions the plugin works
as before, without groups.

What the graph response has:

- `eventGroups`: each group of the run, in the order it started, with its
  key (`label:<id>`, `event:<event ID>` for the commands of a signal
  handler, `update:<update ID>` for those of an update handler; the same
  keys as the `groups` parameter of the Temporal UI), its name, its steps
  (`nodeIds`), its parent and child groups, its status, its start and
  end, and the tokens of the model calls in it.
- `groups` on each step: the keys of its groups, outer groups first.

The steps of a group can include internal steps (for example a memo
upsert or a cancel request to another workflow); the frontend decides
which to show. A group is Running while a step of it is open, Failed when
a step failed, Canceled when a step was canceled, else Completed. Once the
run has ended, a group with a step left open (an activity abandoned by a
timeout or a termination, a timer that had not fired) is Failed when a
step of it failed or the run failed, timed out or was terminated, else
Canceled, and it ends when the run ended. While the status of the run is
unknown, the status comes from the steps.

The name is the label of the group, cut like the summary of a step to its
first line, trimmed; else its ID; a signal handler's group
is `<signal name> (<event ID>)`, an update handler's
`<update name> (<update ID>)`, as in the Temporal UI. A payload codec
encodes the label (not the ID): the backend cannot read it, so the group is
named by its ID and marked `labelUnreadable`.

Temporal records no parent of a group: the events list the groups of a
step as one flat list, outer groups first. The backend infers the nesting.
A group is inside another when every step of it is also in the other one
and the other one comes first in the groups of each of these steps; of
several such groups, the innermost one. So:

- two groups whose steps overlap without one containing the other (for
  example two tags on some of the same steps) have no parent;
- two groups on the same steps nest in the order of the list;
- a group that a workflow puts on a single step inside another group reads
  as nested in it, since the history looks the same.

Commands of a signal or update handler carry only the handler's group, not
the group the workflow was in at that time. A child workflow's step has
the groups of the parent's event; the child's own history has only its own
groups. Groups do not continue across continue-as-new: each run has its
own, and the continued-as-new event counts in the group it was called in.
The groups, their names and their tokens are shown to anyone who may read
the workflow. A run has at most 1000 groups and a step 32; more are left
out (`eventGroupsTruncated`).

On the workflow page:

- **Graph.** Each group is a box around its steps, inside the box of the
  group it is in, up to five groups deep (a group deeper inside is a label,
  see "Where a box cannot be drawn"). The title bar has the name,
  `×3` when three groups are directly inside, the status (in the colors of
  the steps), the duration (the time so far while it runs) and the tokens
  of its model calls; a narrow frame shows the name and the status, and the
  rest in its tooltip. A signal or update group has a dashed border, a mail
  or edit icon and a button that selects the signal or update that started
  it. A lock next to the name says that the label could not be read.
  Internal steps are left out; a group without a step shown has no box.
  Arrows into and out of a box turn outside it and cross its border
  straight.
- **Signals and updates.** While the group of a signal handler, or of an
  update that completed, is expanded, its frame stands for the signal or
  update, which is not drawn as a box of its own: the arrows into it go on
  to the first steps of the group (and to any other step that followed
  it), and selecting it, with the button at the end of the title bar or in
  another tab, selects the frame. Pressing the name of the frame still
  collapses it. A failed, rejected or running update keeps its box, with
  its status, and so does the start of the run when it started a group.
  A signal or update is also a box of its own while its group is collapsed
  or shown as labels, and when it is a step of a group, started more than
  one group, leads to its group only through other steps (signals and
  updates received together, one after the other, do not count), or is not
  in the run. The timeline, the Steps tab and the Event Groups tab list it
  as before.
- **Colors.** A faint color only tells the groups apart: the outermost
  groups take four colors in turn, in the order they started, and the
  groups inside a group have its color (a little darker for each box
  inside). Signal and update groups have the color of messages. A
  collapsed box shows the same color in its background and icon, a label
  in its background and border, and the rows of the timeline and the
  Event Groups tab in a small square; the borders, titles and indents say
  the same without it. The borders of collapsed boxes keep the color of
  their status.
- **Expand and collapse.** The arrow in the title bar collapses a group
  into one box with the same facts and its number of steps; pressing the
  box expands it. Collapsing a group hides the groups inside it. At first
  the outermost groups are expanded; of several groups in one group (the
  rounds of a loop) only the running one, else the last failed one, is
  expanded, the others are a row of collapsed boxes; groups four deep
  start collapsed. A step picked in another tab or in the step panel opens
  its groups.
- **Large runs.** The open frames hold at most 300 boxes (steps and
  collapsed groups directly in them) for the groups the user expanded,
  which come first, and 200 with the groups that open by default. So
  expanding a group can collapse another group that was open by default,
  and as a running workflow grows, open groups can collapse or turn into
  labels. A group the user expands without room stays collapsed and a line
  above the graph says why; only collapsing a group the user expanded makes
  room. The line goes away when the graph is pressed. A step picked in
  another tab inside a group without room is shown by its collapsed group,
  which is selected.
- **Labels instead of frames.** The graph shows groups as labels on their
  steps, with a line above it that says why, when an outermost group alone
  holds more than 300 boxes (a whole batch in one group), when the graph is
  too long to lay out with frames (dagre adds ranks for the frame borders:
  past about `boxes × (2 × depth + 1)` = 1000 it can run out of stack), or
  when laying out the frames fails.
- **Where a box cannot be drawn.** A step that ran between two steps of a
  group without being in it (for example the steps of a signal handler)
  is drawn outside the box, above or below it. Of two groups that share
  steps without one being inside the other, the one that started first
  gets the box; the other one is shown as a label on the top edge of its
  steps, and so are groups more than five deep. A group whose box would
  cover other steps in the layout is shown as labels too.
- **Timeline.** The steps of a group are grouped under a row with the
  group's bar, indented under the group it is in, and collapse like the
  graph (**Expand groups**, **Collapse groups**).
- **Event Groups tab.** Shown when the run has groups: each group with its
  kind, status, steps, groups inside, start, duration and tokens, indented
  under its parent, in the order the groups started, with a note on groups
  the graph shows as labels or not at all. Pressing a group expands it in
  the graph and brings it into view.

When the backend leaves groups out, a line above the graph says so. A run
without groups is laid out as before.

## Workflow definitions

Workflows written in YAML (CNCF Serverless Workflow DSL 1.0, as
[Zigflow](https://github.com/zigflow/zigflow) runs it on Temporal) can show
their definition on a **Definition** tab of their `TemporalWorkflow` entity:
the YAML next to its graph, with a run laid over it. The tab is not part of
this plugin; it comes in two separate packages, so apps without Zigflow do
not carry it:

| Package                                                         | Adds                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| `@kwkevinchan/backstage-plugin-temporal-module-zigflow`         | The Definition tab (frontend, both frontend systems)               |
| `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow` | The route that reads the definition files (module of this backend) |

Setup, the `spec.definition` field of the entity and the configuration
(`temporal.definitions`) are in the
[Zigflow package README](plugins/temporal-module-zigflow/README.md).

| Definition tab: YAML and graph                        | A run on top of the graph                                         |
| ----------------------------------------------------- | ----------------------------------------------------------------- |
| ![YAML next to its graph](docs/images/definition.png) | ![A run laid over the definition](docs/images/definition-run.png) |

## Configuration

The complete set of keys; only `temporal.connection.address` is required.
The `definitions` keys belong to the optional Zigflow backend module
([`plugins/temporal-module-zigflow`](plugins/temporal-module-zigflow/README.md)),
and `actions.allowServiceWrites` belongs to the optional actions registry
backend module
([`plugins/temporal-backend-module-actions`](plugins/temporal-backend-module-actions/README.md)).

```yaml
temporal:
  connection:
    # Temporal frontend service, host:port.
    address: temporal-frontend.temporal.svc:7233
    # Namespaces the plugin may read; requests for others are rejected.
    # Default: only defaultNamespace, which is always included.
    namespaces: [default, orders]
    # Namespace of entities without temporal.io/namespace. Default: default.
    defaultNamespace: default
    # Connect with TLS (server certificate checked with the system's CAs),
    # for example to Temporal Cloud. Default: false. No client certificates.
    tls: true
    auth:
      # none (default) or bearer, see Authentication below.
      type: bearer
      token: ${TEMPORAL_TOKEN}
  # Optional: adds "Open in Temporal UI" links.
  webUi:
    baseUrl: https://temporal-ui.example.com
  # Optional: names of custom search attributes registered in Temporal.
  searchAttributes:
    # Keyword attribute with the entity reference, e.g. component:default/orders.
    entityRef: BackstageEntityRef
    # Keyword attribute set to the user who started a workflow from Backstage.
    initiator: BackstageInitiator
  # Optional: the operations that change workflows (on by default), and the
  # signals and updates that may be sent.
  control:
    enabled: true
    allowedSignals: [addNote, close]
    allowedUpdates: [setPriority]
    # Pause and Unpause. Default: false. Needs Temporal Server 1.30+ with
    # frontend.WorkflowPauseEnabled. A paused run is still shown when this
    # is false.
    pauseEnabled: false
  # Optional: a link to a payload in Temporal External Storage, see Large payloads.
  externalStorage:
    objectUrl: https://console.example.com/s3/{bucket}?prefix={key}
  # Optional (Zigflow backend module): limits of the Definition tab.
  definitions:
    maxBytes: 1048576
    cacheTtlSeconds: 30
    cacheMaxEntries: 100
    maxConcurrentReads: 4
    maxReadsPerMinute: 120
    readFileLocations: false
    # allow:
    #   - host: raw.githubusercontent.com
    #     paths:
    #       - /my-org/my-workflows/
  # Optional (actions registry backend module): allow service principals to
  # invoke write actions (start, signal, update). Defaults to false.
  actions:
    allowServiceWrites: false
  # Optional: where the app mounts the Temporal page, for the links to runs
  # that the Scaffolder and actions registry modules return. Default: /temporal.
  pagePath: /temporal
```

| Key                                    | Default              | Meaning                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connection.address`                   | (required)           | Temporal frontend service, `host:port`.                                                                                                                                                                                                                                                                                                                                           |
| `connection.namespaces`                | `[defaultNamespace]` | Namespaces the plugin may read; `connection.defaultNamespace` is always added to the list. The UI uses one namespace per entity; the API takes it as a parameter.                                                                                                                                                                                                                 |
| `connection.defaultNamespace`          | `default`            | Namespace of entities without `temporal.io/namespace` or `spec.namespace`.                                                                                                                                                                                                                                                                                                        |
| `connection.tls`                       | `false`              | Connect with TLS, the server certificate checked with the system's CAs (for example Temporal Cloud). Client certificates (mTLS) are not supported; see [Authentication](#authentication).                                                                                                                                                                                         |
| `connection.auth.type`                 | `none`               | `none`, or `bearer` to send `Authorization: Bearer <token>`.                                                                                                                                                                                                                                                                                                                      |
| `connection.auth.token`                |                      | Token for `bearer`. A secret: read it from an environment variable.                                                                                                                                                                                                                                                                                                               |
| `webUi.baseUrl`                        |                      | Temporal Web UI (`http:` or `https:` only); adds "Open in Temporal UI" links.                                                                                                                                                                                                                                                                                                     |
| `searchAttributes.entityRef`           |                      | Keyword search attribute with the entity reference of a workflow.                                                                                                                                                                                                                                                                                                                 |
| `searchAttributes.initiator`           |                      | Keyword search attribute set to the user who started or reran a workflow from Backstage.                                                                                                                                                                                                                                                                                          |
| `control.enabled`                      | `true`               | Serve the routes that change workflows and show their buttons. When false, those routes do not exist (404) and custom actions are ignored; see [Workflow controls](#workflow-controls).                                                                                                                                                                                           |
| `control.pauseEnabled`                 | `false`              | Serve `POST .../pause` and `POST .../unpause` and show Pause and Unpause. Needs `control.enabled` not false, Temporal Server 1.30 or newer, and the server dynamic config `frontend.WorkflowPauseEnabled`. Recognizing a paused workflow and treating it as still open does not depend on this key.                                                                               |
| `control.allowedSignals`               | (all)                | Signal names that may be sent.                                                                                                                                                                                                                                                                                                                                                    |
| `control.allowedUpdates`               | (all)                | Update names that may be sent.                                                                                                                                                                                                                                                                                                                                                    |
| `externalStorage.objectUrl`            |                      | Template of the link to a stored payload; `{bucket}` and `{key}` are replaced with the URL-encoded values. Only `https:` templates with a fixed trusted domain (at least two fixed domain labels after `{bucket}`/`{key}`) are used; templates using `{bucket}` as the host warn once in the console and produce no link. See [Large payloads](#large-payloads-external-storage). |
| `overview.maxVisibilityCallsPerSecond` | `5`                  | Maximum visibility calls per second that `POST /api/temporal/workflow-types/overview` starts in each namespace, per backend process (with at most 4 in flight). Rows whose calls wait longer than 15 seconds show `Temporal did not answer in time`, as described for the Workflows tab.                                                                                          |
| `definitions.allow`                    | `[]`                 | Zigflow module: hosts (`host`, supporting leading `*.` wildcard and `:port` or `:start-end` range) and `paths` prefixes allowed for absolute `http(s)` definition URLs. `paths` must be set on hosts backed by a Backstage integration (otherwise startup logs a warning).                                                                                                        |
| `definitions.maxBytes`                 | `1048576`            | Zigflow module: largest definition file read, in bytes (at most 8 MiB).                                                                                                                                                                                                                                                                                                           |
| `definitions.cacheTtlSeconds`          | `30`                 | Zigflow module: how long a definition read from a URL stays in this process's memory, in seconds (`0` turns the cache off, at most 600). Single-instance cache, not shared between backend processes.                                                                                                                                                                             |
| `definitions.cacheMaxEntries`          | `100`                | Zigflow module: most definition files the cache keeps; the least recently used is dropped.                                                                                                                                                                                                                                                                                        |
| `definitions.maxConcurrentReads`       | `4`                  | Zigflow module: most URL reads that run at the same time per backend process; the others wait.                                                                                                                                                                                                                                                                                    |
| `definitions.maxReadsPerMinute`        | `120`                | Zigflow module: most URL reads (cache hits not counted) started per minute per backend process; above it the Definition tab shows an error until the minute ends.                                                                                                                                                                                                                 |
| `definitions.readFileLocations`        | `false`              | Zigflow module: read definitions next to entities from `file:` locations (development catalogs).                                                                                                                                                                                                                                                                                  |
| `actions.allowServiceWrites`           | `false`              | Actions module: allow service principals (for example static `backend.auth.externalAccess` tokens) to call write actions (`start-workflow`, `signal-workflow`, `update-workflow`). Read actions remain available regardless of this setting.                                                                                                                                      |
| `pagePath`                             | `/temporal`          | Path of the Temporal page in the app, for the links to runs (`workflowUrl`) that the Scaffolder and actions registry modules return. Set it when the app mounts the page elsewhere.                                                                                                                                                                                               |

All keys are under `temporal`. The frontend reads `connection.defaultNamespace`,
`webUi`, `control` and `externalStorage.objectUrl`; the token stays in the
backend.

### Authentication

With `auth.type: bearer`, every call to Temporal carries
`Authorization: Bearer <token>`:

```yaml
temporal:
  connection:
    address: temporal-frontend.temporal.svc:7233
    auth:
      type: bearer
      token: ${TEMPORAL_TOKEN}
```

The token is a secret (it is never sent to the browser); read it from an
environment variable or a mounted secret. The plugin passes the token as the
`apiKey` connection option of `@temporalio/client`. The connection uses TLS
only with `tls: true` (server certificate checked with the system's CAs),
for example for an API key of Temporal Cloud; without it, the token is sent
in clear text, for a Temporal server inside a private network. The config
has no client certificates (mTLS); for them, extend `DefaultTemporalService`
in your own factory of `temporalServiceRef`
([example](docs/public-interfaces.md#own-temporalserviceref)).

A self-hosted Temporal server checks such tokens when its `global.authorization`
config sets `jwtKeyProvider.keySourceURIs` (the public keys of the token
issuer, as JWKS), `authorizer: default` and `claimMapper: default`. The
default claim mapper reads the permissions claim (`permissionsClaimName`,
by default `permissions`) with values like `default:read`, meaning the read
role on the `default` namespace. To show workflows, a token with the read
role on the namespaces in `connection.namespaces` is enough; the workflow
controls (start, signal, update, cancel, terminate, rerun) need the write
role.
See the Temporal documentation on server security for the details. The token
is read at startup; restart the backend after it is replaced.

## Large payloads (External Storage)

Workers can keep large payloads out of the workflow history with
[Temporal External Storage](https://docs.temporal.io/external-storage)
(public preview in the Temporal SDKs, TypeScript SDK 1.21 or later): the
SDK stores payloads above a threshold (default 256 KiB) in S3 with the S3
driver, and the history keeps a reference with the bucket, key and SHA-256
of the stored object. The workers set it up; this plugin only shows where the payload is.

```ts
import { S3Client } from '@aws-sdk/client-s3';
import { ExternalStorage } from '@temporalio/common';
import { S3StorageDriver } from '@temporalio/external-storage-s3';
import { AwsSdkS3StorageDriverClient } from '@temporalio/external-storage-s3-aws-sdk';

const driver = new S3StorageDriver({
  client: new AwsSdkS3StorageDriverClient(
    new S3Client({ region: 'us-east-1' }),
  ),
  bucket: 'temporal-payloads',
});
const dataConverter = {
  externalStorage: new ExternalStorage({ drivers: [driver] }),
};
// The same data converter for Worker.create() and new Client().
```

For an S3-compatible service (RustFS, MinIO), give the `S3Client` an
`endpoint` and `forcePathStyle: true`. Temporal does not delete stored
objects: give the bucket a lifecycle rule that keeps objects longer than the
longest workflow run plus the namespace retention period. In a monorepo,
`@temporalio/common` and `@temporalio/proto` must share one copy of
`protobufjs`; with two copies (another dependency wants protobufjs 7) the SDK
fails with "type must be a Type", and a `protobufjs@^8` dependency in the
root package fixes the layout.

Backstage does not read the stored payloads. The plugin has no AWS
dependency and needs no credentials or access to the bucket, so installing
a plugin that shows workflows does not give it access to your data. Where a
payload would be shown, the plugin shows where it is stored:

- the input and output of a step (the step panel) and the memo of a
  workflow: "Stored in External Storage", the size the reference records,
  the location `s3://bucket/key` and the SHA-256 of the stored object, each
  with a copy button, and no content;
- the History tab and the raw events of a step show the events as JSON; a
  stored payload appears in it as `{ "encoding": …, "external": { store,
bucket, key, size, sha256 } }`, not as a card;
- the LLM panel of a model call whose result is stored there says that the
  record is not available and shows where it is. See
  [Model calls and tool calls](#model-calls-and-tool-calls);
- the step summaries and event group labels are read from the history. The
  SDK passes them through the same External Storage pass as other
  payloads, so a summary or label above the threshold is stored too (the
  TypeScript SDK 1.24 does this for every payload of the pass; this was
  read from its source, the other SDKs were not checked). The plugin does
  not read it: the step is named by its type and the group by its ID.

To get from the reference to the object, set a link template. `{bucket}` and
`{key}` are replaced with the URL-encoded bucket and key of the reference,
and the **Open** link appears next to the location:

![The step panel showing an External Storage reference: Stored in External Storage, 1 MB, an s3://temporal-payloads/… location, a SHA-256, copy buttons and an Open link. The plugin does not show the stored content.](docs/images/external-storage.png)

```yaml
temporal:
  externalStorage:
    objectUrl: https://console.example.com/s3/{bucket}?prefix={key}
```

Only templates that start with `https:` are used; with anything else, or
without the setting, there is no link. The bucket and the key come from the
workflow history, so they are encoded and a link is made only when the
result is an `https:` URL whose path has no `.` or `..` segment and still
starts with the path of the template up to the first placeholder. The link
opens the page of your own console, and the permissions of that console
decide who can read the object.

With `{bucket}` in the template, whoever writes the history (the workers
and the clients of the namespace) chooses the bucket of the link. On a
domain shared by many tenants, such as `{bucket}.s3.amazonaws.com`,
`s3.amazonaws.com/{bucket}`, `{bucket}.blob.core.windows.net` or
`storage.googleapis.com/{bucket}`, that bucket can belong to anyone. Write the bucket of your workers into the
template there (`https://temporal-payloads.s3.amazonaws.com/{key}`), and
keep `{bucket}` for a console or a domain that only serves your own
buckets.

To show the bucket in the catalog, create a `Resource` entity for it and
let the `TemporalWorkflow` entity `dependsOn` it. The plugin does not look
bucket entities up.

## Workflow entities

The backend plugin adds the `TemporalWorkflow` kind to the catalog (its
catalog module, `catalogModuleTemporalWorkflowKind`). One entity stands for
one Temporal Workflow Type and its Workflow Definition (the workflow code);
the entity page shows it as **Workflow type**. Its workflow executions are
listed on its Temporal tab.

```yaml
apiVersion: temporal.io/v1alpha1
kind: TemporalWorkflow
metadata:
  name: order-workflow
  description: Reserves stock and confirms an order.
spec:
  owner: group:default/orders-team # required
  workflowType: orderWorkflow # required
  taskQueue: orders
  namespace: default # optional, defaults to connection.defaultNamespace
  system: shop
  lifecycle: production
  dependsOn: [resource:default/orders-db]
```

| Field       | Relations                    |
| ----------- | ---------------------------- |
| `owner`     | `ownedBy` / `ownerOf`        |
| `system`    | `partOf` / `hasPart`         |
| `dependsOn` | `dependsOn` / `dependencyOf` |

`spec.definition` (`format`, `target`) points to the file of the workflow
for its **Definition** tab: a YAML workflow (`serverless-workflow`), drawn as
a graph; see [Workflow definitions](#workflow-definitions).

The workflow executions of the entity are those with that workflow type (and task
queue, when set), or with the entity reference
(`temporalworkflow:default/order-workflow`) in the `searchAttributes.entityRef`
attribute. `workflowType`, `taskQueue` and `namespace` follow the same rules
as the annotations. Allow the kind in `catalog.rules`.

A component (or any entity) that uses a workflow lists it in the standard
`spec.dependsOn`:

```yaml
kind: Component
spec:
  dependsOn:
    - temporalworkflow:default/order-workflow
```

The catalog adds `dependsOn` / `dependencyOf`. The component's Temporal tab
then lists the workflow types it depends on (**Workflow types**), and its
workflow executions are its own (from the annotations, if any) together with
those of each workflow type entity; executions of a workflow type entity
link to it. The merged execution list includes
at most 20 of those workflow types (in the order of their entity references). When
there are more, the tab says it is showing executions of the first 20 of N
types; open a type in **Workflow types** above to see its executions. Only
one level of `dependsOn` is followed: `dependsOn` of a `TemporalWorkflow`
entity is not followed, and a TemporalWorkflow entity's own tab lists only
that type. Workflow entities in another Temporal
namespace than the component's, or that the user may not read
(`temporal.workflow.read`), are left out. `dependsOn` is used rather than a
new relation type because it means what the link means ("needs this to
work"), the catalog graph and the about card already show it, and it needs
no processor for other kinds.

## Annotations

| Annotation                  | Meaning                                             |
| --------------------------- | --------------------------------------------------- |
| `temporal.io/namespace`     | Temporal namespace; defaults to `defaultNamespace`. |
| `temporal.io/task-queue`    | Task queue of the entity's workflows.               |
| `temporal.io/workflow-type` | Workflow types, separated by commas.                |

```yaml
metadata:
  annotations:
    temporal.io/namespace: default
    temporal.io/task-queue: orders
    temporal.io/workflow-type: orderWorkflow,paymentWorkflow
```

These annotation keys are chosen by this unofficial plugin; they are not
defined by Temporal.

An entity's workflows are the executions that match the task queue **and** one
of the workflow types (each is optional), **or** carry the entity reference in
the `searchAttributes.entityRef` attribute, when that is configured. Annotation
values may only contain letters, digits and `. _ - : /`; other values are
rejected so they cannot change the visibility query.

## Permissions

| Permission                    | Resource type       | Used for                                                                                                                                 |
| ----------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal.workflow.read`      | `catalog-entity`    | Workflow list, details, step graph, progress, event history, inputs and results, failure details, model call records, Zigflow definition |
| `temporal.workflow.list`      | `temporal-workflow` | Temporal page and its schedules; everything of `temporal.workflow.read` for a workflow opened without an entity                          |
| `temporal.workflow.query`     | `catalog-entity`    | Run a query chosen by the user (the Query dialog)                                                                                        |
| `temporal.workflow.start`     | `catalog-entity`    | Start a workflow of the entity or from the Temporal page; pause, resume and run its schedules                                            |
| `temporal.workflow.signal`    | `catalog-entity`    | Send a signal to a running or paused workflow                                                                                            |
| `temporal.workflow.pause`     | `catalog-entity`    | Pause a running workflow or unpause a paused one. The routes exist only when `temporal.control.pauseEnabled` is true                     |
| `temporal.workflow.update`    | `catalog-entity`    | Send an update (also used by the example custom action)                                                                                  |
| `temporal.workflow.cancel`    | `catalog-entity`    | Ask a running workflow to cancel                                                                                                         |
| `temporal.workflow.terminate` | `catalog-entity`    | Terminate a running workflow, with a reason                                                                                              |
| `temporal.workflow.rerun`     | `catalog-entity`    | Start a run again with the same input                                                                                                    |

The plugin registers the permissions and checks them on every request. The
entity permissions use the entity as the resource. `temporal.workflow.list`
allows the Temporal page, which lists the workflows of the allowed
namespaces, and opening any of them without an entity, with everything
`temporal.workflow.read` shows. It is a resource permission on the
`temporal-workflow` resource type (a workflow): a policy can allow it,
deny it, or return a conditional decision with these rules (see
[Workflow conditions](#workflow-conditions)). An unconditional
ALLOW lets a user read every workflow. When a
request names an entity (`entityRef`), the entity permissions are checked as
before. Whoever may read a workflow sees all of it: the inputs and results,
the event history, the whole failures (stack trace and cause chain) and the
records of its model calls (see [Security](#security)).
Access is open by default: with the permission
framework disabled, or with the allow-all policy (as in the development
backend), every signed-in user can read every entity's workflows. To restrict
it, handle these permissions in your Backstage permission policy. Both are
resource permissions on the catalog entity, so a policy can reuse catalog
rules. For example, to give access to the owners of the entity:

```ts
import {
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import { isResourcePermission } from '@backstage/plugin-permission-common';

if (
  request.permission.name.startsWith('temporal.') &&
  isResourcePermission(request.permission, 'catalog-entity')
) {
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.info.ownershipEntityRefs ?? [],
    }),
  );
}
```

The permission backend sends this conditional decision to the catalog to
resolve; this is covered by an integration test in the backend plugin.

### Workflow conditions

The backend plugin registers these rules for the `temporal-workflow`
resource type, used by `temporal.workflow.list`:

| Rule                | Params          | Allows the workflows                                                  |
| ------------------- | --------------- | --------------------------------------------------------------------- |
| `HAS_WORKFLOW_TYPE` | `workflowTypes` | of one of these workflow types                                        |
| `HAS_TASK_QUEUE`    | `taskQueues`    | on one of these task queues                                           |
| `IN_NAMESPACE`      | `namespaces`    | of one of these Temporal namespaces                                   |
| `IS_INITIATOR`      | `claims`        | started by one of these users (`temporal.searchAttributes.initiator`) |

For the Temporal page, the conditions become a Temporal visibility query
that is added to the list query (`allOf` with AND, `anyOf` with OR).
`IN_NAMESPACE` is decided for the namespace being listed, because a
visibility query cannot filter on the namespace; a list whose conditions
match no workflow of the namespace is refused (403). `not` is only accepted
around `IN_NAMESPACE`. `IS_INITIATOR` allows nothing when the initiator
search attribute is not configured. A workflow opened without an entity is
checked against the same rules.

For example, to let users see the workflows they started in the `default`
namespace:

```ts
import {
  createTemporalWorkflowConditionalDecision,
  temporalWorkflowConditions,
} from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';
import { isResourcePermission } from '@backstage/plugin-permission-common';

if (isResourcePermission(request.permission, 'temporal-workflow')) {
  return createTemporalWorkflowConditionalDecision(request.permission, {
    allOf: [
      temporalWorkflowConditions.inNamespace({ namespaces: ['default'] }),
      temporalWorkflowConditions.isInitiator({
        claims: user?.info.ownershipEntityRefs ?? [],
      }),
    ],
  });
}
```

A backend module can add more rules with
`coreServices.permissionsRegistry.addPermissionRules` and
`temporalWorkflowPermissionResourceRef` from
`@kwkevinchan/backstage-plugin-temporal-node/alpha`. A rule's `toQuery`
returns a visibility query (the part after `WHERE`).

## Workflow controls

> **Security.** The operations are on by default. Without a permission
> policy (the allow-all policy), every signed-in user may start, cancel and
> terminate workflows. `allowedSignals` and `allowedUpdates` only limit the
> names of signals and updates; they do not stop cancel or terminate.
> Restrict the operations with a policy (below) or turn them off.

The operations that change workflows (start, signal, update, cancel,
terminate, rerun, pause and unpause, custom actions, and pause, resume
and run now on schedules) come with the two core packages: the routes
with the backend plugin, the buttons with the frontend plugin. Turn them
all off with one key, read by both:

```yaml
temporal:
  control:
    enabled: false
```

The backend then serves none of those routes (they answer 404 without a body), ignores the
custom actions that modules add (with a warning in the log; the modules
still start), and the pages show no buttons for them. Reading, Query and the
Definition tab are not affected. The Scaffolder steps `temporal:workflow:start`,
`temporal:workflow:signal` and `temporal:workflow:update` fail with a message that names the key;
`temporal:workflow:wait` keeps working. Query needs `temporal.workflow.query`
and is never turned off by this key.

Pause and unpause are separate and off by default. Set
`temporal.control.pauseEnabled: true` on the backend and the frontend,
and enable `frontend.WorkflowPauseEnabled` on Temporal Server 1.30 or
newer. The same permission, `temporal.workflow.pause`, allows both. A
paused workflow is still open: it is not finished, it cannot be rerun,
and its history can still change. Terminate ends it at once. A signal is
queued until it is unpaused. A cancellation request is recorded and takes
effect after unpause. Query and update are rejected while it is paused.
Listing or recognizing `Paused` does not need `pauseEnabled`. Servers
older than 1.30 reject a visibility filter of `ExecutionStatus = 'Paused'`.

The details page has an action bar with the operations that fit the run:

- running: **Signal…**, **Update…**, **Cancel** and **Terminate**, and **Pause** when `pauseEnabled` is true;
- paused: **Signal…**, **Cancel**, **Terminate**, and **Unpause** when `pauseEnabled` is true; **Update…** stays visible and disabled;
- closed: **Rerun** (not offered while the run is paused);
- always: **Query…** (also when `temporal.control.enabled` is false). A query of a paused run answers 409.

Pause and Unpause ask for confirmation and take an optional reason, kept
in the history with the caller's identity.

Cancel and Terminate ask for confirmation; Terminate needs a reason, which is
kept in the history. Rerun starts a new workflow with the input, workflow
type, task queue, memo, timeouts, retry policy and search attributes of the
run's start event, under a new workflow ID, and opens it. The Signal, Update
and Query dialogs offer the names the workflow defines (read with the
`__temporal_workflow_metadata` query of the Temporal SDKs; any name can be
typed; the backend lists them at `GET .../message-definitions`), take the arguments as
JSON and show the result or the error, for example the message of an update
validator.

A `TemporalWorkflow` entity can describe the signals, updates and queries of
its workflow in `spec.messages`. The dialogs then show the description,
fill the arguments with the example and, for a signal, update or query with
an `inputSchema` (JSON Schema of its one argument), show a form instead of
the JSON field (with `@rjsf/core`, as in the Scaffolder). An input schema
whose JSON is larger than 64 KiB (65536 characters) or nested more than 32
levels deep, a schema that cannot be compiled, or a form that fails while
it is shown gives the JSON field with a note instead. `userField` names a
property of the argument that is filled with the signed-in user's entity
reference and cannot be changed in the form; the workflow should still check
it, since a request can be sent without the form. Message definitions the entity
describes are listed even when no worker answers the metadata query.

```yaml
spec:
  workflowType: releaseWorkflow
  messages:
    updates:
      - name: approve
        description: Approve or reject the release
        inputSchema:
          type: object
          required: [approved]
          properties:
            approved: { type: boolean, title: Approve }
            comment: { type: string, title: Comment }
            by: { type: string, title: Approver }
        example: { approved: true }
        userField: by
    queries:
      - name: approvalState
        description: Phase, pending approvals and the decision
```

The backend reads the entity of the run (the entity the page is shown for,
one it depends on, or the one that matches the workflow type and task queue)
with the caller's permissions; an entity the caller cannot read describes
nothing.

**Start workflow** is on the Temporal tab of `TemporalWorkflow` entities and
on the Temporal page. For an entity, the workflow type and task queue come
from its spec, and the input is filled with `spec.exampleInput` (an array of
arguments, or one value):

```yaml
spec:
  workflowType: ticketWorkflow
  taskQueue: support
  exampleInput:
    title: Printer is out of paper
```

The backend only starts the entity's own workflow types on its task queue,
and sets the `searchAttributes.entityRef` and `searchAttributes.initiator`
attributes (when configured) to the entity and the user. From the Temporal
page, the workflow type and task queue are typed in. Leave the workflow ID
empty to have one made from the workflow type.

Every operation is checked with the permission framework, and a button the
user may not use is disabled with the reason as tooltip. **By default every
operation is allowed**: with the allow-all policy (or the permission framework
off), every signed-in user can use them. The permissions are resource
permissions on the workflow's entity: the entity the page is shown for, else
the entity in the `searchAttributes.entityRef` attribute. When the workflow
belongs to the page's entity through a `TemporalWorkflow` entity it depends on,
that entity must allow the permission too. A workflow without
an entity (opened from the Temporal page) is only controlled when the policy
allows the permission without conditions. Starting from the Temporal page
also needs `temporal.workflow.list`. The operations on one workflow, and
queries, first load it with the read checks: `temporal.workflow.read` on the
entity (with `entityRef`; the workflow must belong to it, 404 otherwise), or
`temporal.workflow.list` for a workflow it covers when no `entityRef` is
given, else `temporal.workflow.read` on the entity of the search attribute.
A user with `temporal.workflow.signal` but without read access gets 403.
Queries only read the workflow; they need `temporal.workflow.query` besides
the read permission. Denied requests answer 403. Terminate, cancel and
update apply to the workflow's execution chain (`firstExecutionRunId` without
`runId`), so they reach whichever run in the chain is currently running even
after Continue-As-New; their permissions and entity membership are still checked
on the opened run (assuming runs in one chain belong to the same entity —
while the workflow ID stays constant and Temporal preserves search attributes
when omitted, workflow code can change workflow type, task queue or search
attributes on Continue-As-New, which can associate a continued run with another
entity in environments that match entities or permissions on those fields).
Signal stays locked to the opened run because Temporal's signal API has no
chain check: signal answers 409 (with `continuedAsNewRunId` when continued as
new) if that run is not running. Update and terminate answer 409 when
the chain has ended or the workflow ID now belongs to a different chain; cancel
answers 202 when the chain has ended, because Temporal does nothing for it; when
the Temporal server does not report the chain ID, these operations act on the
opened run only; start
and rerun answer 409 when the workflow ID is taken; schedule operations answer
409 when Temporal refuses the operation in the state of the schedule. Each
operation is recorded with the auditor service (`workflow-start`,
`workflow-signal`, `workflow-update`, `workflow-query`, `workflow-cancel`,
`workflow-terminate`, `workflow-pause`, `workflow-unpause`,
`workflow-rerun`, `workflow-action`), with the user, the
workflow (and `firstRunId` / `scope: 'chain'` for chain operations) and the
operation. The Temporal history shows the user as the identity
(`backstage:user:default/jane`).

```yaml
temporal:
  control:
    # Empty or absent allows every name.
    allowedSignals: [addNote, close]
    allowedUpdates: [setPriority]
    # Off by default. Needs Temporal Server 1.30+ and
    # frontend.WorkflowPauseEnabled.
    pauseEnabled: true
```

A policy that lets only the owners of an entity terminate or cancel its
workflows, and everyone start, signal and update them:

```ts
import {
  catalogConditions,
  createCatalogConditionalDecision,
} from '@backstage/plugin-catalog-backend/alpha';
import { isPermission } from '@backstage/plugin-permission-common';
import {
  temporalWorkflowCancelPermission,
  temporalWorkflowTerminatePermission,
} from '@kwkevinchan/backstage-plugin-temporal-common';

if (
  isPermission(request.permission, temporalWorkflowTerminatePermission) ||
  isPermission(request.permission, temporalWorkflowCancelPermission)
) {
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.info.ownershipEntityRefs ?? [],
    }),
  );
}
```

To turn an operation off for everyone, return `{ result: AuthorizeResult.DENY }` for
its permission.

Inputs and results (of the workflow and of each activity) are decoded like
the default data converter does and shown as JSON. Payloads that cannot be
decoded are described instead (see
[Payloads the plugin cannot decode](#payloads-the-plugin-cannot-decode)).
Whoever may read a workflow sees its inputs and results (see
[Security](#security)).

## Payloads the plugin cannot decode

The plugin has no codec. A payload that is not JSON is never sent to the
browser; the page shows what kind of payload it is, its encoding and size,
and its other metadata. The kind comes from the `encoding` of the payload:

| Kind            | Encoding                                              | What the page says                                                            |
| --------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| Encrypted       | `binary/encrypted`                                    | Encrypted by a payload codec, with the key ID (`encryption-key-id`) if given. |
| Binary data     | `binary/plain`                                        | Not text, so only the size is shown.                                          |
| Protobuf binary | `binary/protobuf`                                     | The message type (`messageType`); reading it needs the protobuf schema.       |
| Invalid JSON    | `json/plain` or `json/protobuf`, with invalid content | The content is not valid JSON.                                                |
| Custom encoding | any other encoding                                    | Encoded by a payload codec or a custom data converter.                        |

Known limits:

- The content of an encrypted payload cannot be seen. The plugin does not
  decrypt payloads.
- "Encrypted" is recognized by convention (`binary/encrypted` is the
  encoding of the Temporal encryption samples). A codec that uses another
  encoding name is shown as a custom encoding.
- If you use a payload codec, the signals, updates and workflow starts sent
  from the page carry plain JSON, because the backend has no codec. Their
  input stays in plain text in the history.

## Schedules

Temporal schedules start workflows on a calendar or an interval. The
Temporal page lists the schedules of the default namespace, and the
Temporal tab of an entity lists those that start its workflow types (on its
task queue, when it has one). Each one shows when it
runs (`every 1h`, `02:00 on MONDAY-FRIDAY`, with its time zone), whether it
is paused and why, its next run and a link to the workflow of its last run.

Unless `temporal.control.enabled` is false, each schedule has **Pause** or **Resume** and
**Run now**. They need `temporal.workflow.start`, since a schedule starts
workflows: on the entity whose workflow types it starts, or without
conditions on the Temporal page, which also needs `temporal.workflow.list`
without conditions. Each one is recorded with the auditor
(`schedule-pause`, `schedule-unpause`, `schedule-trigger`). Creating and
changing schedules is left to code or the Temporal UI.

The Temporal page lists schedules for users that may list every workflow
(`temporal.workflow.list` without conditions); an entity's list needs
`temporal.workflow.read` on the entity. At most the first 500 schedules of a
namespace are read, and the list of an entity describes at most 100 of the
schedules whose task queue decides (the list is then marked `truncated`). A schedule whose memo or arguments cannot be decoded
(an encoding the default converter does not know, such as encryption or
compression by a codec) is listed and operated like any other.

## Templates (Scaffolder)

Software templates can start workflows, wait for them and send them signals
or updates with the actions of
[`@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal`](plugins/scaffolder-backend-module-temporal),
and let the user pick a workflow with the `TemporalWorkflowPicker` field of
[`@kwkevinchan/backstage-plugin-scaffolder-module-temporal`](plugins/scaffolder-module-temporal).
The actions run as the user who runs the template, through the plugin's own
routes, so the same permissions and audit records apply. `start`, `signal` and
`update` refuse a task that does not run as a user (for example one started with a
static token) unless `temporal.scaffolder.allowServiceWrites` is `true`, since
the permission framework does not apply the policy to service principals;
`wait` only reads and accepts any initiator. Other plugins can
do the same from the frontend with `temporalApiRef`.

## Extending

New frontend system, with the blueprints of
`@kwkevinchan/backstage-plugin-temporal-react/alpha`:

```ts
TemporalWorkflowActionBlueprint.make({
  name: 'approve',
  params: {
    loader: () => import('./ApproveButton').then(m => m.ApproveButton),
    filter: workflow => workflow.status === 'Running',
  },
});
```

`TemporalWorkflowSectionBlueprint` adds a tab in the same way, and
`TemporalWorkflowListActionBlueprint` a control above the workflow lists
(its `filter` gets the entity, absent on the Temporal page). They attach to
the shared mount point `api:temporal/workflow-extensions`, so they show on
the pages of the entity tab and of the Temporal page. In the legacy system, pass
`workflowActions`, `workflowSections`, `workflowListActions` and
`scheduleActions` to `EntityTemporalContent` and to `TemporalPage`. Components get the workflow, `reload` and
`workflowHref` as props (`TemporalWorkflowExtensionProps` from `@kwkevinchan/backstage-plugin-temporal-react`).

### Entry points and the two frontend systems

The frontend plugin (`@kwkevinchan/backstage-plugin-temporal`) has one entry
point for each frontend system, and `@kwkevinchan/backstage-plugin-temporal-react`
holds the shared API ref, legacy extension types, and four workflow/schedule
blueprints:

- `.` of `temporal` is the legacy frontend system: `temporalPlugin`, the page
  components (`EntityTemporalContent`, `TemporalPage`, the cards) and
  `createTemporalControlActionDef()`. The definitions you pass as props
  (`TemporalWorkflowActionDef` and the others) and `temporalApiRef` are in `.`
  of `temporal-react`.
- `./alpha` of `temporal` is the new frontend system: the plugin as the default
  export and `TemporalControlActionBlueprint`; `./alpha` of `temporal-react`
  exports the four workflow/schedule blueprints. Both are `@alpha`, so their
  shape can change before a stable release.

Both entry points show the same pages, and both read the same shared
extensions, so an action or tab from either system appears on the entity tab
and on the Temporal page. The two systems differ in five ways:

| Topic                      | Legacy (`.`)                                                                                                                                                                    | New (`./alpha`)                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Extension ID               | `id` is a string you choose. When two definitions have the same `id`, the first one is used; yours come before the shared ones.                                                 | The ID is the extension ID that Backstage makes from the kind, the namespace and the name (`temporal-workflow-action:my-plugin/approve`), and it is unique in the app.          |
| Error and loading handling | The component renders as it is. An error in it is not caught here.                                                                                                              | The blueprint wraps the component in `ExtensionBoundary` and `Suspense` (with no fallback). An error stays in the extension, and the loader runs lazily.                        |
| Section title              | `title` is not checked; an empty `title` gives a tab with no name.                                                                                                              | `TemporalWorkflowSectionBlueprint` throws an error for an empty `title`.                                                                                                        |
| Page frame                 | `TemporalPage` draws its own page and a `Temporal` header.                                                                                                                      | The page shows inside the app's page, under the header that the app draws from the plugin title.                                                                                |
| Order and custom ID        | The buttons of the operations come first, then your definitions in the order of the prop. `createTemporalControlActionDef({ id })` sets the `id`; it defaults to the action ID. | The order is the one in which Backstage gives the extensions attached to the mount point. `TemporalControlActionBlueprint` has no `id` option; the extension name gives the ID. |

When you move an app from the legacy system to the new one, check these five
points for each extension you wrote.

To change one of the plugin's own extensions, such as the Temporal page,
take it from the plugin with `getExtension()` and install the plugin with
`withOverrides()`. The plugin does not export its extensions by name; the IDs
are `page:temporal`, `entity-content:temporal`,
`entity-card:temporal/workflow-summary`,
`entity-card:temporal/related-workflows`, `api:temporal`,
`temporal-workflow-action:temporal/controls`,
`temporal-workflow-list-action:temporal/start` and
`temporal-schedule-action:temporal/controls`.

```ts
import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';

export default createApp({
  features: [
    temporalPlugin.withOverrides({
      extensions: [
        temporalPlugin
          .getExtension('page:temporal')
          .override({ params: { path: '/pipelines', title: 'Pipelines' } }),
      ],
    }),
  ],
});
```

`api:temporal` takes its parameters as a callback, so give it your own
implementation of `TemporalApi` like this (a plain object, as for the page,
makes the app fail at startup):

```ts
temporalPlugin.getExtension('api:temporal').override({
  params: defineParams =>
    defineParams({
      api: temporalApiRef,
      deps: {},
      factory: () => myClient,
    }),
});
```

To remove an extension, disable it in `app.extensions`. The shared mount
point `api:temporal/workflow-extensions` is internal to the Temporal plugin
(`@alpha`).

Backend modules that serve their own routes under `/api/temporal` use the
plugin's access checks through `temporalAccessServiceRef`
(`@kwkevinchan/backstage-plugin-temporal-node/alpha`). To decide access in
another way, add your own factory for that ref to the backend; the default
factory that the backend package brings is then skipped.

Backend modules can add custom workflow actions with
`temporalControlExtensionPoint.addControlAction()` from
`@kwkevinchan/backstage-plugin-temporal-node/alpha`. Actions
are ignored, with a warning, when `temporal.control.enabled` is false. An action is served as
`POST .../actions/:actionId`; the backend reads the workflow, checks the
action's permission on its entity, runs the optional `filter`, records the
call with the auditor and passes a Temporal client to `handle`. The client
carries the backend's connection: it reaches every workflow of the namespace,
and any other namespace the credentials of that connection can reach, while the permission was only checked for the workflow of the request: an
action that signals, starts or changes other workflows must check the
permissions for those itself, with `temporalAccessServiceRef` from
`@kwkevinchan/backstage-plugin-temporal-node/alpha`: `loadWorkflow()` reads
the other workflow and its entity, then `authorizeOn()` checks the
permission on that entity (`context.entityRef`), and on `matchedEntityRef`
too when it is set and differs: the `TemporalWorkflow` entity the workflow
belongs to through a `dependsOn` relation.

```ts
temporal.addControlAction({
  id: 'escalate',
  permission: temporalWorkflowUpdatePermission,
  filter: workflow => workflow.status === 'Running',
  async handle(ref, body, { client }) {
    const handle = client.workflow.getHandle(ref.workflowId, ref.runId);
    return handle.executeUpdate('setPriority', { args: ['high'] });
  },
});
```

The frontend plugin shows it as a button that runs the action and shows the
result. New frontend system, with the blueprint of
`@kwkevinchan/backstage-plugin-temporal/alpha`:

```ts
TemporalControlActionBlueprint.make({
  name: 'escalate',
  params: {
    actionId: 'escalate',
    label: 'Escalate',
    confirm: 'Raise the priority to high?',
    // Optional: disables the button without the permission.
    permission: temporalWorkflowUpdatePermission,
    filter: workflow => workflow.status === 'Running',
  },
});
```

Legacy system: add
`createTemporalControlActionDef({ actionId: 'escalate', label: 'Escalate' })`
of `@kwkevinchan/backstage-plugin-temporal` to `workflowActions`. Custom components can call the
actions, the operations and the reads with `temporalApiRef`
(`runWorkflowAction`, `signalWorkflow`, `getWorkflow`, …).
The development apps have an example (`packages/backend/src/escalateAction.ts`).

The other backend code that only needs Temporal uses the shared connection
from `@kwkevinchan/backstage-plugin-temporal-node`, without loading the
backend plugin or its routes:

```ts
import { temporalServiceRef } from '@kwkevinchan/backstage-plugin-temporal-node';

env.registerInit({
  deps: { temporal: temporalServiceRef },
  async init({ temporal }) {
    const client = await temporal.getClient({ namespace: 'default' });
    // client.workflow.start(...), client.workflow.list(...)
  },
});
```

| What                                                                              | Import from                                            |
| --------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `temporalServiceRef`, its type, `DefaultTemporalService`, client                  | `@kwkevinchan/backstage-plugin-temporal-node`          |
| `temporalAccessServiceRef`, `temporalHistoryStepsServiceRef`, extension points, … | `@kwkevinchan/backstage-plugin-temporal-node/alpha`    |
| Permission conditions, `temporalAccessServiceFactory`, history steps factory      | `@kwkevinchan/backstage-plugin-temporal-backend/alpha` |
| Permissions, API types and paths, annotations                                     | `@kwkevinchan/backstage-plugin-temporal-common`        |
| Experimental types (LLM, Event Groups) and internal helpers                       | `@kwkevinchan/backstage-plugin-temporal-common/alpha`  |
| `TemporalControlActionBlueprint`                                                  | `@kwkevinchan/backstage-plugin-temporal/alpha`         |
| `createTemporalControlActionDef`                                                  | `@kwkevinchan/backstage-plugin-temporal`               |

## Security

- **Secrets stay in the backend.** The Temporal token
  (`connection.auth.token`) is marked as a secret in the config schema and
  is never sent to the browser. Read them from
  environment variables or mounted secrets, not from files in git.
- **Access is open by default, operations included.** The operations that
  change workflows are on by default (`temporal.control.enabled`). With the
  allow-all policy, or with the permission framework off, every signed-in
  user can read every workflow of the configured namespaces (including
  inputs and results) and start, cancel and terminate workflows.
  `control.allowedSignals` and `control.allowedUpdates` only limit the
  names of signals and updates; they do not stop cancel or terminate.
  Write a permission policy before you enable the plugin for people who
  should not have that (see [Permissions](#permissions)), or set
  `temporal.control.enabled: false` to keep the plugin read-only.
- **Inputs and results can contain personal or secret data.** Whoever may
  read a workflow (`temporal.workflow.read` on its entity, or
  `temporal.workflow.list` without one) sees its contents too: the inputs
  and results, the event history, the whole failures and the records of
  its model calls. To limit who sees the contents, limit who may read the
  workflow: write a policy for `temporal.workflow.read` on the entities
  (for example with `isEntityOwner`), and keep `temporal.workflow.list` for
  people who may read every workflow it allows. The plugin has no way today
  to show a workflow to someone without its contents; a codec that
  encrypts payloads in the workers keeps them unreadable for everyone in
  Backstage.
- **Least privilege towards Temporal.** The token only needs the read
  role on the namespaces in `connection.namespaces` (plus the write role if
  you use the operations). List only the namespaces Backstage should see.
- **No access to your buckets.** The plugin does not read payloads in
  External Storage and has no AWS credentials or SDK; it shows the
  location from the reference in the history. The bucket and the key come
  from the workflow history, so the optional link template
  (`externalStorage.objectUrl`) encodes them and accepts only `https:`
  templates. A codec that encrypts payloads in the workers limits what a
  leaked object shows.
- **TLS is off by default.** Without `connection.tls: true`, a bearer token
  (`auth.type: bearer`) is sent without TLS, for a Temporal server inside a
  private network. Turn TLS on for any server across an untrusted network.
- **Content Security Policy.** The form of a message definition with an
  `inputSchema` validates with `@rjsf/validator-ajv8` (5.24), and ajv 8
  compiles every schema into a function with `new Function`, so it needs
  `'unsafe-eval'` in `script-src`. Backstage's default policy has it
  (`@backstage/backend-defaults` 0.18.1 sets
  `script-src 'self' 'unsafe-eval'` for the ajv validation of the
  frontend). With a stricter
  `backend.csp`, the browser refuses the compile, and the signal, update
  and query dialogs show the JSON field with a note instead of the form.
- **Operations are recorded.** Every operation is checked with the
  permission framework and recorded with the auditor, and the Temporal
  history shows the user as the identity. Limit signal and update names
  with `control.allowedSignals` and `control.allowedUpdates`, or turn the
  operations off with `control.enabled: false`.
- **Trust boundaries.** The plugin relies on clear boundaries across the
  catalog, Temporal, URL readers, external storage links and Scaffolder:
  - **Entity-to-workflow mappings are declared by catalog authors.** Workflow
    type, task queue and namespace annotations (`temporal.io/*`),
    `TemporalWorkflow` `spec` fields, and `spec.dependsOn` references are
    declared in catalog YAML files. Permissions are checked against those
    declared entities (and matched `TemporalWorkflow` entities for
    `dependsOn`), so restrict who can register or edit catalog entities:
    someone who can register an entity that points at a task queue can read
    every workflow on it, inputs and results included.
  - **Search attributes trust anyone who can write to Temporal.**
    `temporal.searchAttributes.entityRef` and `temporal.searchAttributes.initiator`
    are trusted by entity ownership matching and the `IS_INITIATOR` permission
    rule to the same extent as callers that can start workflows or set search
    attributes in the configured Temporal namespaces. Restrict write access to
    Temporal namespaces accordingly, or omit those keys if external writers
    should not determine ownership or `IS_INITIATOR`.
  - **Zigflow definition reading (`temporal.definitions.*`).** If a
    `temporal.definitions.allow` entry specifies a `host` without `paths`,
    every path on that host is allowed; on hosts with a configured Backstage
    integration, entity authors can read any repository accessible to that
    integration's credentials, so **`paths` must be set on integration-backed
    hosts** (at startup `DefinitionReader.fromConfig` logs a warning if an
    integration-backed entry omits `paths`). `serverless-workflow` definitions read only `.yaml` and `.yml` files
    within the allowed scope (the entity's repository/folder for relative
    targets, or the allowed `host` and `paths` for absolute URLs) up to
    `maxBytes`, and return their text only when they are valid definitions. Successful
    URL reads are cached in memory for `definitions.cacheTtlSeconds` (default 30 s, per
    process), and concurrent and per-minute reads are capped, so page views do not use
    up the API quota of the source host. `file:` targets
    (`definitions.readFileLocations: true`) must be regular files in the
    folder of the entity file, also after symlinks are resolved; keep
    `readFileLocations: false` outside local development. HTTP
    redirects are governed by Backstage's `UrlReader` rather than
    re-checking `temporal.definitions.allow` (`@backstage/backend-defaults@0.18.1`:
    `FetchUrlReader` validates up to 5 redirects against
    `backend.reading.allow`, `HarnessUrlReader` allows same-origin redirects
    or `backend.reading.allow`, and SCM integration readers such as GitHub,
    GitLab, Bitbucket, Azure and Gitea follow redirects with `fetch`). For relative targets, URL parsing treats only the first path
    segment after the ref marker (`/blob/`, `/tree/`, `/raw/`, `/edit/`,
    `/src/branch/`, or `/<owner>/<repo>/` on `raw.githubusercontent.com`) as
    the ref, matching `@backstage/integration`. If an entity lives on a branch
    whose name contains `/` (such as `feature/x`), `feature` is treated as
    the ref and `x` as a folder: relative targets still cannot leave the same
    repository (`repoKey` must match), authenticated GitHub/GitLab/Gitea API
    reads query `?ref=feature` and return 404, while unauthenticated or raw
    endpoints that resolve slash-containing refs server-side (such as
    `raw.githubusercontent.com` or a tokenless GitHub integration falling back
    to `rawBaseUrl`) can follow `../y/wf.yaml` onto a sibling `feature/y`
    branch in the same repository. Avoid registering catalog entities on branch
    names containing `/` when branch-level isolation within the same
    repository is required.
  - **External Storage link templates (`externalStorage.objectUrl`).** Putting
    `{bucket}` in the path (`https://console.example.com/s3/{bucket}?prefix={key}`)
    or as a subdomain under a fixed domain (`https://{bucket}.s3.example.com/{key}`)
    keeps links on that domain; using `{bucket}` as the entire host
    (`https://{bucket}/...`) or before fewer than two fixed domain labels
    (`https://{bucket}.com/...`) lets the workflow history value choose the
    domain. Keep a fixed trusted host or domain suffix (at least two fixed
    domain labels after `{bucket}`/`{key}`) in `objectUrl`; otherwise the
    frontend warns once in the browser console and produces no link. A
    fixed domain does not fix the bucket: on a domain shared by many
    tenants (`*.s3.amazonaws.com`, `s3.amazonaws.com/{bucket}`,
    `*.blob.core.windows.net`, `storage.googleapis.com/{bucket}`) a link
    with `{bucket}` can point to a bucket of anyone, so write your own
    bucket into the template there. A bucket or key that is `.` or `..`
    in a path segment, or a link whose path no longer starts with the
    template's path up to the first placeholder, gives no link.
  - **Memo entries shown as stored payloads.** The memo gives JSON entries
    as they are, so the details page shows an entry as stored in External
    Storage only when it has exactly the form the backend writes for a
    reference (`encoding: json/protobuf`, an `s3` store, a lowercase hex
    SHA-256, a size and no other keys). Whoever writes the memo can still
    write that form, as a worker can write any reference: the link
    template above decides where such a link can go.
  - **Scaffolder `temporal:workflow:wait` outputs.** `temporal:workflow:wait`
    writes `searchAttributes` and (when `includeResult: true`) `result` to
    Scaffolder task outputs. `result` is the decoded payload shell from
    `GET .../result`; a JSON value is `result.value`. While the action reads
    Temporal as the caller who runs the template, once stored in task outputs,
    who can view them is decided by Scaffolder task permissions rather than
    `temporal.workflow.read`. Restrict Scaffolder task visibility or
    avoid `includeResult: true` and sensitive search attributes in shared
    templates.

Please report vulnerabilities privately, see [SECURITY.md](SECURITY.md).

## Development

Requirements: Node.js 22 or 24, Yarn 4 through Corepack, and Docker or the
Temporal CLI for a local Temporal server.

```sh
corepack enable
yarn install

yarn start        # legacy frontend app + backend
yarn start:next   # new frontend system app + backend

yarn tsc          # type check
yarn lint:all     # lint
yarn test         # unit tests
yarn build:all    # build every package
yarn constraints  # dependency rules (yarn.config.cjs)
yarn boundaries   # boundary scan of tracked files
```

The frontend runs on <http://localhost:3000> and the backend on
<http://localhost:7007>. Put local overrides in `app-config.local.yaml`, which is
ignored by git.

The development backend expects a Temporal server on `localhost:7233` (for
example `temporal server start-dev --search-attribute BackstageEntityRef=Keyword --search-attribute BackstageInitiator=Keyword --search-attribute ApprovalPending=Bool`).
Start the example workflows for the `example-orders` component with:

```sh
yarn workspace example-worker start
```

Large payloads: the example worker needs a local RustFS (an S3-compatible
store) on port 9100 and the `PAYLOAD_S3_*` variables. The worker then uses
Temporal External Storage (threshold 128 KiB) and also runs `reportWorkflow`,
with about 1 MB of JSON, 180 KiB of JSON and a PNG as outputs. The backend
needs no S3 settings: it shows where the payloads are. To try the **Open**
link, set a template (Playwright reads the same variable). Stop a running
example worker first (Ctrl+C in its terminal; the old worker has no S3
configuration). Keep the Temporal server. The compose file refuses to start
without the access key and the secret key:

```sh
export PAYLOAD_S3_ENDPOINT=http://localhost:9100 PAYLOAD_S3_BUCKET=temporal-payloads
export PAYLOAD_S3_ACCESS_KEY=dev-access PAYLOAD_S3_SECRET_KEY=dev-secret-key
export APP_CONFIG_temporal_externalStorage_objectUrl='https://s3-console.example.test/{bucket}?prefix={key}'
docker compose -f examples/docker-compose.rustfs.yaml up -d

# Frontend and backend. Use start:next for the new frontend system app.
yarn start

# In another terminal, with the same variables exported:
yarn workspace example-worker start
```

`yarn workspace example-worker start` creates the bucket when it is missing,
runs the example workflows until the finished ones complete, and then exits;
the approval and deployment workflows stay open. When it has exited, the
External Storage smoke test, which only reads the history and needs no worker,
runs with `SMOKE_S3=1 yarn test:e2e e2e-tests/payloads.test.ts`. To operate workflows from
Backstage afterwards, run `yarn workspace example-worker serve` with the same
variables. When you are done, stop `yarn start` and the worker, and stop
RustFS with the variables set (`-v` also deletes the stored objects):

```sh
docker compose -f examples/docker-compose.rustfs.yaml down -v
```

The example worker also runs two generate/check/revise workflows:
`draftReviewWorkflow` (draft, review, revise until the score is high
enough; done in round 4 of 5) and `longRefineWorkflow` (25 rounds that
continue as new every 10 rounds), and two fake LLM agents without a model:
`agentWorkflow` (four rounds of model call and tools, a retried tool, and a
long answer stored in S3 when the worker uses it) and
`mixedAgentWorkflow` (ordinary activities, model calls, two tools in
parallel and a child workflow). Model calls use the activity type and
payload shape of the Vercel AI SDK integration.

The YAML example workflows (`examples/workflows`, shown on the Definition
tab of `example-yaml-order-workflow`) run in Zigflow. Start a Zigflow worker
with the files, then the runs (the command also runs the worker of their
activities until the runs are done):

```sh
docker run -d --name zigflow --network host \
  -e TEMPORAL_ADDRESS=localhost:7233 -e DISABLE_TELEMETRY=true \
  -e CONVERT_FAILURE_DATA=false -e WORKFLOW_FILE= \
  -e WORKFLOW_DIRECTORY=/app/workflows \
  -v "$PWD/examples/workflows:/app/workflows:ro" \
  ghcr.io/zigflow/zigflow:0.18.0-core \
  run --health-listen-address 127.0.0.1:3901 --metrics-listen-address 127.0.0.1:9901
yarn workspace example-worker zigflow
SMOKE_ZIGFLOW=1 yarn test:e2e   # adds the run on the Definition tab
```

Signals, updates, queries and workflows started from Backstage need a running
worker; this one keeps polling until Ctrl+C:

```sh
yarn workspace example-worker serve
```

Smoke tests sign in as the guest user, open the Temporal tab, open a failed
workflow, select the failed step in the graph and check its input and error,
switch to the grouped events, open a running workflow, a `TemporalWorkflow`
entity and its runs, a component that depends on workflow entities, and the
Temporal page from the sidebar, and save a screenshot of every step. A
second test takes the details page in the dark theme. The control tests
(`e2e-tests/workflow-controls.test.ts`, with `example-worker serve` running) start a
ticket workflow, signal, query and update it, run the custom Escalate
action, cancel it, rerun it and terminate the rerun, in both themes. The
LLM tests (`e2e-tests/llm.test.ts`) open the fake agent and mixed agent
runs, the LLM panel and the timeline:

```sh
npx playwright install chromium
yarn test:e2e        # legacy frontend app
yarn test:e2e:next   # new frontend system app
```

Dependency versions of `@backstage/*` packages use the `backstage:^` range,
resolved from the release in `backstage.json` by the Backstage Yarn plugin.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## License

Copyright The backstage-plugin-temporal Authors.

Licensed under the [Apache License, Version 2.0](LICENSE).
