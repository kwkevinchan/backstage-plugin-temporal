# Architecture

English | [繁體中文](zh-TW/architecture.md)

Terminology follows the [Glossary](glossary.md).

This guide answers: which packages make up the plugin and what does each layer
do, where can you extend it, and why is it built this way? It is the map to read
before you choose packages, write a backend module or a permission policy, or
contribute. For installation and configuration, see the
[README](../README.md). For the contributor workflow, see
[CONTRIBUTING.md](../CONTRIBUTING.md).

- [Packages](#packages)
- [The layers](#the-layers)
- [Extension points](#extension-points)
- [Design decisions](#design-decisions)

## Packages

![The thirteen packages: in the Backstage app, temporal-react (web library), temporal and its four modules; in the middle, temporal-common (shared library); in the Backstage backend, temporal-node (node library), temporal-backend and its four modules. Backend modules depend on temporal-node and temporal-common; scaffolder-module-temporal depends on temporal-react and temporal-common; temporal-module-approvals, temporal-module-zigflow and temporal-module-llm depend on temporal, temporal-react and temporal-common. The frontend calls the backend over HTTP.](images/package-map.excalidraw.svg)

All names carry the prefix `@kwkevinchan/backstage-plugin-`. Teal is the
core and library packages, purple the optional modules. The [README](../README.md#packages) has
the table with the role of each package and
[which ones to install](../README.md#packages).

- **Shared library** (`temporal-common`): permissions, HTTP API types and
  paths, annotation constants, `TemporalWorkflow` entity helpers, and the
  `TemporalTemplate` transpiler (`.`),
  plus experimental types and internal helpers shared by the packages of this
  plugin (`./alpha`). Both sides depend on it directly.
- **Node library** (`temporal-node`): the shared Temporal client service
  (`temporalServiceRef`), `TemporalPluginClient` (`.`), the access service ref,
  the history steps service ref, the control and graph extension points, the
  permission resource ref, and visibility query helpers (`./alpha`). Backend
  modules depend on `temporal-node` and `temporal-common`, not on
  `temporal-backend`.
- **Web library** (`temporal-react`): `temporalApiRef`, `TemporalApi`,
  `temporalCodecApiRef`, `TemporalCodecApi`, and
  the legacy extension definition and prop types (`.`), plus the five
  workflow/schedule/step extension blueprints (`./alpha`). Frontend plugins and
  modules import `temporal-react` directly without triggering
  `@backstage/no-mixed-plugin-imports`.
- **Core, backend** (`temporal-backend`): serves `/api/temporal`, reads and
  operates workflows, checks access, adds the `TemporalWorkflow` and
  `TemporalTemplate` kinds to the catalog, and exports permission rules and
  conditions (`./alpha`). One `backend.add()` installs all of it.
- **Core, frontend** (`temporal`): the entity tab, the details page,
  the Temporal page, browser-side Codec Server decoding, and the buttons of the
  operations, for both frontend systems. It needs the backend.
- **Approvals** (`temporal-module-approvals`): standalone `/temporal-approvals`
  inbox, decision drawer, and pending approvals card for workflows declaring
  `spec.approval`. Needs `temporal` and `temporal-backend` (no extra backend
  module).
- **LLM** (`temporal-module-llm`, `temporal-backend-module-llm`): model and
  tool call enrichment, `GET .../llm-calls/:eventId`, and the graph/timeline/panel
  views for the official Temporal AI integrations (experimental). Each one
  needs the core of its side.
- **Zigflow** (`temporal-module-zigflow`, `temporal-backend-module-zigflow`): the
  Definition tab. Each one needs the core of its side.
- **Actions registry** (`temporal-backend-module-actions`): five actions
  that AI assistants and MCP clients call as the user.
- **Scaffolder** (`scaffolder-backend-module-temporal`,
  `scaffolder-module-temporal`): template actions, the workflow picker field,
  and zero-config task auto-redirect to Temporal runs.
- **Development only** (never published): `packages/app`, `packages/app-next`,
  `packages/backend` and `packages/example-worker`.

What works with what:

| You install                                                      | What you get                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal-backend` only                                          | The API (reads, Query, operations unless `temporal.control.enabled` is false), the `TemporalWorkflow` kind (plus `TemporalTemplate` when `temporal.templates.enabled` is true), and the shared client and extension points for your own backend code. |
| `temporal-backend` in a backend without the catalog plugin       | The same without the kind: the backend skips the catalog module.                                                                                                                                                                                      |
| `temporal` and `temporal-backend`                                | Every core page of the plugin in both frontend systems (plus browser-side Codec Server decoding when `temporal.codec.endpoint` is set); no `/temporal-approvals` page, no Definition tab, no LLM panel, and no Scaffolder field.                      |
| `temporal` without a reachable `temporal-backend`                | The pages load and show an error that names `@kwkevinchan/backstage-plugin-temporal-backend` (or the error of the request when the backend cannot be reached); nothing works.                                                                         |
| Approvals frontend module (`temporal-module-approvals`)          | Standalone `/temporal-approvals` inbox, decision drawer, and Home pending approvals card; uses `temporal-backend` directly with no extra backend module.                                                                                              |
| LLM frontend module and LLM backend module                       | Model and tool call nodes, timeline badges, and the LLM panel on the workflow graph (experimental). Without the backend module, steps remain plain steps.                                                                                             |
| Zigflow frontend module without the Zigflow backend module       | The Definition tab says that the backend serves no workflow definitions.                                                                                                                                                                              |
| Zigflow backend module without `temporal-backend` (same backend) | The backend skips the module; the route does not exist.                                                                                                                                                                                               |
| Scaffolder backend module                                        | The four actions, calling a reachable `temporal-backend` (possibly another backend) as the user. With the operations turned off there, `start`, `signal` and `update` fail with a message.                                                            |

### Why two core packages

The backend is the core: without a frontend, Backstage backend code can still
call Temporal through it. The frontend always goes with the backend and is
never installed alone. The `TemporalWorkflow` kind is something the backend
needs (it reads the entities to decide which workflows belong to them), so it
comes with the backend. The operations are two halves of one feature, the
routes and the buttons, so each half lives in the core of its side, behind
one key (`temporal.control.enabled`). The aim is the least setup to get
started: one package and one `backend.add()` in the backend, one package in
the app.

The cost:

- **Operating is on by default.** The plugin can change workflows as soon as
  it is installed. The permission policy decides who may do so, or the key
  turns it off (see [Security](reference/security.md)).

## The layers

A request in `temporal-backend` goes down four folders in order
([Figure 1](how-it-works.md#figure-1-one-request-through-the-layers)). The table
and the classes are described in
[CONTRIBUTING.md](../CONTRIBUTING.md#backend-layout). In short:

| Layer           | Responsibility                                                                                                                                                                                                                                                                                | In clean-architecture terms |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `routes/`       | Parse and validate the request, check access (and that a started workflow is the entity's), audit the operations, call services.                                                                                                                                                              | Controllers                 |
| `access/`       | `DefaultTemporalAccessService`: permission checks and catalog lookups.                                                                                                                                                                                                                        | Authorization               |
| `services/`     | The query classes (`EntityWorkflowSources`, `WorkflowHistoryReader`, `WorkflowListQueries`, `WorkflowQueries`, `CatalogWorkflowQueries`), `WorkflowCommands` (the operations), `ScheduleOwnership` (which schedules a caller may operate) and the conversion from Temporal data to API types. | Use cases                   |
| `repositories/` | `TemporalReadRepository` (the read calls), `TemporalWriteRepository` (the operations), `TemporalScheduleRepository` (schedules), `callTemporal` (the deadline and the error mapping of every call) and the Temporal error mapping.                                                            | Gateways                    |

The model (the API types) is in `temporal-common`, and the shared client and
extension points are in `temporal-node`. The classes are plain. `plugin.ts`
creates and wires them, and
there is no repository interface and no dependency-injection container inside
the plugin. The routes that change workflows are their own router
(`routes/controlRoutes.ts`), mounted by `plugin.ts` unless
`temporal.control.enabled` is false. Every call to Temporal is made by one
of the three repositories, through `callTemporal` (see
[Deadlines](#deadlines)). The services are given the repositories. What both
layers need (payload formats, the deadlines, the fixed error messages) is
in `lib/`. The experimental LLM adapters and call-detail route live in the
separate backend module `temporal-backend-module-llm`, wired through
`temporalGraphExtensionPoint` and `temporalHistoryStepsServiceRef`.

### Deadlines

The Temporal client sets no deadline on a call: a call to a server that does
not answer would wait for ever. Every call of the backend has one, set by
`callTemporal` in `repositories/` with `connection.withDeadline`. It covers
every gRPC request made inside the call, including those of a schedule client.
The deadlines are constants, not settings:

| Calls                                                                                                         | Deadline  |
| ------------------------------------------------------------------------------------------------------------- | --------- |
| One read: a workflow's describe, a page of history, a schedule's describe                                     | 10 s      |
| A list or a count (`listWorkflowExecutions`, `countWorkflowExecutions`, the schedule list with all its pages) | 15 s      |
| An operation: signal, cancel, terminate, start, rerun, a schedule's pause, unpause and trigger                | 10 s      |
| A query of the user                                                                                           | 35 s      |
| The queries that read a workflow's metadata                                                                   | 5 s       |
| An update: its send, and each of up to five polls for its outcome                                             | 30 s each |

The Temporal server ends a query that no worker answers after 30 seconds,
and answers the send or a poll of an update after at most 20 seconds, with
the update's stage when it is not finished yet. The deadlines of queries and
updates are a little longer so that the server's own answer arrives first.
An update that is slow but finishes within its polls succeeds.

A call that misses its deadline answers `503` ("Temporal did not answer in
time", or "No worker answered in time" for a query, an update or an
operation). So do a call that Temporal rate limits (`RESOURCE_EXHAUSTED`:
the backend's own connection is limited, not the user), and a connection
that cannot be opened ("Temporal is not reachable", as for an unavailable
server). The deadline does not follow the HTTP request: a request that the
browser abandons still waits for its call to end.

The access service sits between routes and services but also uses the query
services (it has to read a workflow to decide who may see it). Among the query
services, `EntityWorkflowSources` is used by `WorkflowHistoryReader`,
`WorkflowQueries`, and `WorkflowListQueries`. `WorkflowHistoryReader` is used by
`WorkflowQueries` and `WorkflowListQueries`, and exposed to backend modules
such as `temporal-backend-module-llm` via `temporalHistoryStepsServiceRef`.
`CatalogWorkflowQueries` uses `WorkflowQueries` and `WorkflowListQueries`.
None depends on a class that uses it.

On the frontend, `TemporalClient` (the default `temporalApiRef`) reads and
operates through the backend. The buttons of the operations read `temporal.control.enabled` themselves and
render nothing when it is false, in both frontend systems. The screens use
`@backstage/ui`.

## Extension points

You can extend the plugin without changing it. The usage and examples are in
[Extending](public-interfaces.md). This table lists what exists.

| You want to                                           | Use                                                                                                                                                                           | Where                                               |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Add a button to the details page                      | `TemporalWorkflowActionBlueprint` (new frontend system) or `workflowActions` (legacy)                                                                                         | `temporal-react/alpha`, `temporal`                  |
| Add a tab to the details page                         | `TemporalWorkflowSectionBlueprint` or `workflowSections`                                                                                                                      | `temporal-react/alpha`, `temporal`                  |
| Add a control above the workflow lists                | `TemporalWorkflowListActionBlueprint` or `workflowListActions`                                                                                                                | `temporal-react/alpha`, `temporal`                  |
| Customize graph, timeline, or drawer rendering        | `TemporalStepExtensionBlueprint` or `stepExtensions`                                                                                                                          | `temporal-react/alpha`, `temporal`                  |
| Call the plugin from another plugin                   | `temporalApiRef`                                                                                                                                                              | `temporal-react`                                    |
| Call Temporal from other backend code                 | `temporalServiceRef` (`getClient()`)                                                                                                                                          | `temporal-node`                                     |
| Add a backend action that changes a workflow          | `temporalControlExtensionPoint.addControlAction()`; served as `POST …/actions/:actionId` with the same access check, its permission, an optional `filter` and an audit record | `temporal-node/alpha`                               |
| Enrich workflow graphs with custom step or group data | `temporalGraphExtensionPoint.addGraphEnricher()` (with `temporalHistoryStepsServiceRef` for reading history steps)                                                            | `temporal-node/alpha`                               |
| Show a backend action as a button                     | `TemporalControlActionBlueprint` or `createTemporalControlActionDef()`                                                                                                        | `temporal` (`/alpha`)                               |
| Reuse the plugin's access checks in your own routes   | `temporalAccessServiceRef` (`loadWorkflow()`, `authorizeOn()`)                                                                                                                | `temporal-node/alpha`                               |
| Decide access in another way                          | Add your own factory for `temporalAccessServiceRef`; the default factory is then skipped                                                                                      | backend                                             |
| Add permission rules for workflows                    | `permissionsRegistry.addPermissionRules` with `temporalWorkflowPermissionResourceRef`                                                                                         | `temporal-node/alpha`                               |
| Restrict who may do what                              | A Backstage permission policy using the permissions and conditions of the plugin                                                                                              | [Permissions](reference/permissions.md#permissions) |

A custom action receives a Temporal client that carries the backend's connection
and its credentials: it reaches every workflow of the namespace, and any other
namespace those credentials can reach, while the permission was only checked for
the workflow of the request. An action that touches other workflows must check
permissions for those itself. See [Extending](public-interfaces.md).

## Design decisions

These are decisions the code relies on, with their reasons.

- **The operations are in the core, behind one key.** `temporal.control.enabled:
false` removes the routes that change workflows (404, not 403) and their
  buttons, so an installation that only wants to look at workflows can be
  sure that the backend has no such route. The extension point for custom
  actions stays registered, so modules that add actions still start.
- **One access service, shared.** Read paths and operation paths call the same
  `loadWorkflow()`. Modules reuse it through `temporalAccessServiceRef` instead
  of repeating the checks, so there is one definition of "who may see this
  workflow". The interface is the one deliberate contract in the plugin (see
  [CONTRIBUTING.md](../CONTRIBUTING.md#backend-layout)).
- **Shared definitions live in `temporal-common`.** Frontend and backend must
  agree on types, permission names and paths. `plugins/temporal-common` is the
  single source, tested against a fixture, and both sides import it directly.
- **No database in the plugin.** Temporal already is the system of record. The
  plugin queries it each time and keeps only a small in-memory cache (progress of
  closed runs), so there is nothing to migrate or to keep consistent.
- **A workflow belongs to an entity by matching, not by registration.** An
  entity's workflows are those with its workflow types on its task queue
  (annotations or `TemporalWorkflow` spec), or with its reference in a search
  attribute. Nothing is stored in the catalog per execution.
- **One `TemporalWorkflow` entity is one Workflow Type, and components link with
  `dependsOn`.** It means what the link means ("needs this to work"), the catalog
  graph and the about card already show it, and it needs no processor for other
  kinds ([README](reference/configuration.md#workflow-entities)).
- **Workflows are a permission resource.** `temporal.workflow.list` is a
  resource permission on `temporal-workflow` with rules (workflow type, task queue, namespace, initiator) that the backend
  turns into a Temporal visibility query for lists. Entity permissions stay on
  the catalog entity, so catalog rules (such as `isEntityOwner`) work.
- **The plugin does not read payloads in External Storage.** Reading them would
  need AWS credentials and an SDK in the plugin, and read access to a bucket that
  holds customer data, for a plugin that only shows workflows. It shows where a
  payload is stored, with an optional link to your own console, whose permissions
  decide who can read the object
  ([Large payloads](reference/configuration.md#large-payloads-external-storage)).
- **Plain classes, no abstraction in advance.** No repository interfaces and no
  container: the layers are folders, and `plugin.ts` passes the objects to each
  other.
- **Custom geometry over dagre instead of adopting ELK.** Flat step graphs already
  ran synchronously on `@dagrejs/dagre` (MIT) inside `@xyflow/react`. Adding
  event-group frames, row wrapping at minimum readable zoom, stacked loop/group
  frames, and orthogonal edge-lane routing incrementally on top of dagre kept
  layout synchronous, preserved identical coordinates for graphs without frames
  (verified by `layoutBaseline.ts`), and avoided adding `elkjs` (which brings a
  larger bundle and an asynchronous/worker layout model). Whether ELK was
  formally benchmarked or prototyped against these requirements beforehand is
  unconfirmed (no evaluation record exists in the repository).
- **Synchronous layout within bounds (`CHAIN_LAYOUT_LIMIT`, `ARROW_LAYOUT_LIMIT`, and `COMPOUND_LIMIT`).**
  Synthetic 1,000-step benchmarks on Chromium V8 (and Node 24) measured pure
  layout at `171.8 ms` (`286.4 ms` in Node) for a sparse mixed 1,000-step /
  1,776-edge graph (`edgeKindTint` over all 1,776 edges took `0.7 ms`),
  `80.1 ms` (`169.4 ms` in Node) for 1,000 steps in 100 groups, and `124.7 ms`
  (`208.0 ms` in Node) for a 1,000-step chain, with standalone production
  `WorkflowGraph` first paint at `326–840 ms`. Because sparse 1,000-step
  layouts stay well under 1 second, the synchronous layout model, node
  rendering (no `onlyRenderVisibleElements`), and existing lookup helpers are
  kept as-is. Dense parallel graphs produce far more arrows (for example,
  sequential parallel batches can reach thousands of edges) and slow down
  dagre's crossing minimization, so `ARROW_LAYOUT_LIMIT` (`2400`) caps edge
  count before entering dagre. Dagre's recursive DFS also overflows the V8 call
  stack on ungrouped chains at `1,755` steps in Node (`1,772` steps in
  Chromium), so `CHAIN_LAYOUT_LIMIT` (`1200`) rejects deeper chains before
  entering dagre and directs users to the Steps tab alongside
  `COMPOUND_LIMIT` (`1000`).
- **The SDK's major is the plugin's major.** The backend uses `@temporalio/client`
  1.x, one minor at a time (`~`). A new major of it is a new major of the
  plugin packages ([Compatibility](../README.md#compatibility)).
- **Optional packages stay out of apps that do not need them.** The Zigflow tab
  and the LLM views for the official Temporal AI integrations each ship as
  separate frontend and backend module pairs (`temporal-module-zigflow` /
  `temporal-backend-module-zigflow` and `temporal-module-llm` /
  `temporal-backend-module-llm`). Apps without them carry no YAML editor or
  LLM UI. Event Groups remain built into the core and are read from the history
  directly.
- **Formats written by workers are tested on both sides.** Official Temporal AI
  integration payloads and Event Groups are recorded as histories
  (`test-fixtures/llm-integrations`, `test-fixtures/event-groups`). The backend
  reads them with its own code, and the frontend tests of those views read graph
  responses built from the same histories.
- **Synchronous `llmCall` history reads stay well under 200 ms.**
  Benchmarking `LlmWorkflowQueries.llmCall` (in `temporal-backend-module-llm`)
  in-process on Node `v24.22.2` against
  ~5,000-event synthetic agent histories (covering Vercel AI SDK `toolCallId`,
  OpenAI Agents SDK inference and dense inferred calls, queried at the first, middle, and last
  model-call step across 3 warmups + 15 timed iterations) measured medians of
  `28.21–41.02 ms` (max single run `52.76 ms`), well inside the `200 ms`
  per-request target, so `llmCall` keeps its simple full-prefix read alongside
  `MAX_STEP_EVENTS` (`5000`).
- **Large-payload `buildWorkflowGraph` timings stay unguarded (decoded eagerly without a size cap).**
  Temporal defaults enforce a 2 MB single-payload limit (warning at 512 KB) and
  a 50 MB / 51,200-event history limit (warnings at 10 MB / 10,240 events).
  We benchmarked compiled `plugins/temporal-backend/dist/services/graph.cjs.js`
  in-process on Node `v24.22.2` against synthetic histories from
  `plugins/temporal-backend/src/__testUtils__/syntheticHistory.ts`.
  Each run used 3 warmups and 10 timed iterations with uninstrumented
  `buildWorkflowGraph` + `JSON.stringify`, plus an instrumented pass wrapping
  `convert.decodePayloads` with zero `toDisplayJson` calls:

  | Scenario                                                     | `buildWorkflowGraph` med / max | `decodePayloads` med | Other med  | `JSON.stringify` med / max | Response JSON               |
  | ------------------------------------------------------------ | ------------------------------ | -------------------- | ---------- | -------------------------- | --------------------------- |
  | 24 × ~2 MB result, structured (149 events, 48.00 MB raw)     | `196.55 / 214.09 ms`           | `168.49 ms`          | `4.21 ms`  | `176.25 / 194.17 ms`       | `48.03 MB` (`48,030,510 B`) |
  | 24 × ~2 MB result, string (149 events, 48.00 MB raw)         | `66.40 / 91.28 ms`             | `59.06 ms`           | `2.58 ms`  | `138.16 / 157.56 ms`       | `48.03 MB` (`48,031,390 B`) |
  | 4,985 events, 830 × 10 KiB in+out, structured (16.95 MB raw) | `85.45 / 101.83 ms`            | `63.50 ms`           | `19.62 ms` | `58.98 / 70.67 ms`         | `18.00 MB` (`17,997,747 B`) |
  | 4,985 events, 830 × 10 KiB in+out, string (17.00 MB raw)     | `32.98 / 59.36 ms`             | `15.64 ms`           | `16.26 ms` | `39.78 / 51.24 ms`         | `18.04 MB` (`18,044,937 B`) |

  Decode (`Buffer.from(..., 'base64')` + `JSON.parse`) dominates
  `buildWorkflowGraph`, while response serialization matches decode time near the
  50 MB history limit (~373 ms combined for structured 24 × 2 MB). The graph
  response always carries the decoded payloads. Large-payload history
  generators live in
  `plugins/temporal-backend/src/__testUtils__/syntheticHistory.ts`
  (`largePayloadFewStepsHistory`, `largePayloadManyEventsHistory`).

Back to [the documentation index](README.md).
