# Contributing

Thanks for your interest. The project is pre-alpha, so please open an issue to
discuss larger changes before sending a pull request.

## Workflow

1. Fork the repository and create a branch from `main`.
2. `corepack enable && yarn install` (this also installs the git hooks).
3. Make your change, with tests where it makes sense.
4. Run the checks locally:

   ```sh
   yarn tsc && yarn lint:all && yarn test && yarn build:all
   yarn constraints && yarn boundaries
   yarn lint:deps
   yarn lint:openapi
   ```

5. If a published package (`plugins/*`) changes, add a changeset with
   `yarn changeset` and describe the change for users.
6. Open a pull request against `main`.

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

## Releasing

Releases are cut by the maintainer from `main`, with
[changesets](https://github.com/changesets/changesets). The fourteen published
packages have one version: `.changeset/config.json` puts
`@kwkevinchan/backstage-plugin-temporal-common`, `-temporal-node`,
`-temporal-react`, `-temporal-backend`, `-temporal`,
`-temporal-module-approvals`, `-temporal-backend-module-llm`,
`-temporal-module-llm`, `-temporal-backend-module-zigflow`,
`-temporal-module-zigflow`, `-temporal-backend-module-actions`,
`-temporal-backend-module-scaffolder-worker`,
`-scaffolder-backend-module-temporal` and `-scaffolder-module-temporal` (all
under `@kwkevinchan/backstage-plugin-`) in one `fixed` group, so a changeset
for one of them raises all fourteen to the same version.

Before the first run of the **Release** workflow (or whenever a brand-new
package such as `@kwkevinchan/backstage-plugin-temporal-module-approvals` is
added for the first time), set up:

- **The `npm-release` environment** (Settings → Environments): add the
  maintainer as a required reviewer and limit deployment branches to `main`.
  GitHub creates an environment that a workflow names but that does not exist
  yet, without any protection, on the first run, so create it before the first
  dry run.
- **Trusted Publishing on npmjs.com** (step 3): for each package (including any
  newly added package after its first publish), add a GitHub Actions trusted
  publisher for this repository, workflow `release.yml` and environment
  `npm-release`, and allow `npm publish` for it. Publishers created on
  npmjs.com after 2026-09-03 allow only `npm stage publish` by default, and
  this workflow publishes directly.

1. `yarn changeset version`: bumps the versions, updates the internal
   dependency ranges and writes the changelogs. Then `yarn install` (not
   `--immutable`: the workspace versions are in `yarn.lock`). Review and
   commit both in a pull request.
2. On the merged `main`, run the **Release** GitHub Actions workflow
   (`.github/workflows/release.yml`) with `dry_run: true` first to verify the
   full build, tests, API reports, and `pack --dry-run` output for all fourteen
   packages on a clean `ubuntu-latest` runner.
3. Run the **Release** workflow from `main` with `dry_run: false`. After a
   maintainer approves deployment to the `npm-release` GitHub environment, the
   workflow installs without restoring a package-manager cache, runs the full
   verification suite, publishes in topological order with
   `yarn workspaces foreach --all --no-private --topological npm publish --access public --provenance --tolerate-republish`,
   and then tags the release commit automatically (`yarn changeset tag` and
   `git push origin --tags`).
   - With npm Trusted Publishing configured on each package for
     `.github/workflows/release.yml` (environment `npm-release`), Yarn exchanges
     the GitHub OIDC token directly without a stored `NPM_TOKEN` secret.
   - For the initial publish of a brand-new package (before Trusted Publishing
     can be registered on npmjs.com), set a short-lived granular `NPM_TOKEN`
     secret in the `npm-release` environment, publish once with `--provenance`,
     register Trusted Publishing on the new package (allowing `npm publish`),
     and delete the token. The workflow uses `NPM_TOKEN` only for packages
     that are not on npm yet. Packages already on npm still publish through
     Trusted Publishing, so their publishing access can keep disallowing
     tokens.
   - Dry runs (`dry_run: true`) skip both publishing and tagging.

Private packages (`"private": true`) are not published. The development
packages in `packages/` (`app`, `app-next`, `backend`, `example-worker`)
are private.

## Package layers

`temporal-common` holds the shared definitions; `temporal-node` holds the
backend service refs, HTTP client and extension points; `temporal-react` holds
the frontend API ref, extension types and blueprints; the backend and frontend
packages are the plugin; backend modules build on `temporal-common` and
`temporal-node`, and frontend modules on `temporal-common` and `temporal-react`
(with `temporal/ui` for companion UI building blocks):

| Package                                     | Depends on (of this repository)                 |
| ------------------------------------------- | ----------------------------------------------- |
| `temporal-common`                           | nothing                                         |
| `temporal-node`                             | `temporal-common`                               |
| `temporal-react`                            | `temporal-common`                               |
| `temporal-backend`                          | `temporal-common`, `temporal-node`              |
| `temporal`                                  | `temporal-common`, `temporal-react`             |
| `temporal-module-approvals`                 | `temporal-common`, `temporal-react`, `temporal` |
| `temporal-backend-module-llm`               | `temporal-common`, `temporal-node`              |
| `temporal-backend-module-zigflow`           | `temporal-common`, `temporal-node`              |
| `temporal-backend-module-actions`           | `temporal-common`, `temporal-node`              |
| `temporal-backend-module-scaffolder-worker` | `temporal-common`, `temporal-node`              |
| `scaffolder-backend-module-temporal`        | `temporal-common`, `temporal-node`              |
| `temporal-module-llm`                       | `temporal-common`, `temporal-react`, `temporal` |
| `temporal-module-zigflow`                   | `temporal-common`, `temporal-react`, `temporal` |
| `scaffolder-module-temporal`                | `temporal-common`, `temporal-react`             |

`yarn constraints` (`yarn.config.cjs`) checks these directions: `common-library`
never depends on Node-only, browser-only or other workspace packages;
`temporal-node` and `temporal-react` depend only on `temporal-common`;
`temporal-backend` depends only on `temporal-common` and `temporal-node`;
`temporal` depends only on `temporal-common` and `temporal-react`; backend
modules depend only on `temporal-common` and `temporal-node` at runtime (not
`temporal-backend`); frontend packages never depend on backend packages or
Node-only packages; and no published package depends on a private one.

`yarn lint:deps` ([dependency-cruiser](https://github.com/sverweij/dependency-cruiser),
`.dependency-cruiser.cjs`) checks the layers inside the packages: `temporal-common`
imports nothing else of this repository; other packages import `temporal-common`,
`temporal-node`, `temporal-react` and core packages only through their entry
points; in the backend, `services/` imports neither `repositories/` (only the
types of the repositories it is given) nor Express, and `repositories/` and
`lib/` nothing above them; in the frontend, the files without React (the
timeline model, the layout, the arrow routes and the event groups of the graph)
reach no component and no React package, and only component files (`.tsx`)
import a package of `@xyflow`; in the Zigflow frontend module, the components
of the Definition tab import `api.ts` for types only (they are given their
`DefinitionSource`), except `DefinitionContentPage.tsx`, which creates the
client. Each rule says why in its `comment`.

## Shared definitions

The permissions, types, annotation constants, API paths and the
`TemporalWorkflow` entity helpers live in `plugins/temporal-common`
(`@kwkevinchan/backstage-plugin-temporal-common`). Experimental types (LLM
calls, Event Groups) and internal helpers shared by the packages of this plugin
(including the Zigflow definition helpers) live in its `./alpha` entry point
(`@kwkevinchan/backstage-plugin-temporal-common/alpha`). The unit tests of
`temporal-common` check the permissions against `test-fixtures/permissions.json`.

The LLM adapters of the official Temporal AI integrations are tested
against recorded histories in `test-fixtures/llm-integrations` (see its
README; rename task queues, workflow types and IDs, worker identities and
paths before adding one). The event groups are tested the same way against
`test-fixtures/event-groups`.
The frontend tests of the event group views read graph responses written
from some of these histories with the backend's graph builder: run
`yarn sync:test-graphs` when the shape of the graph changes
(`plugins/temporal/src/testGraphs/README.md`).
Large payloads use Temporal External
Storage: the backend tests use references written by the official S3 driver
(`plugins/temporal-backend/src/__testUtils__/externalStorage.ts`).

The root `package.json` depends on `protobufjs@^8` only so that one copy of
it is hoisted: `@temporalio/common` and `@temporalio/proto` must share it,
or External Storage fails with "type must be a Type" (other dependencies
want protobufjs 7).

## Backend layout

`plugins/temporal-backend/src` has four folders a request goes down in
order, and two for the other parts of the package:

| Folder          | Holds                                                                                                                                                                                                                                                                                           | In clean-architecture terms |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `routes/`       | Express handlers: parse and validate the request, call access and services (`router.ts` reads, `controlRoutes.ts` operates)                                                                                                                                                                     | Controllers                 |
| `access/`       | `DefaultTemporalAccessService`: permission checks and catalog lookups; `WorkflowTypeEntities`: the links to the entity of a workflow type                                                                                                                                                       | Authorization               |
| `services/`     | The query classes below, `WorkflowCommands`, `ScheduleOwnership` and the conversions from Temporal data to API types                                                                                                                                                                            | Use cases                   |
| `repositories/` | `TemporalReadRepository` (the read calls), `TemporalWriteRepository` (the operations), `TemporalScheduleRepository` (schedules) and the Temporal error mapping                                                                                                                                  | Gateways                    |
| `lib/`          | What `services/` and `repositories/` share: JSON payloads, the parser of External Storage references, the deadlines of calls and the fixed messages of their errors; and two lists that `routes/` and `repositories/` share (the workflow ID reuse policies, the names of the Backstage errors) |                             |
| `catalog/`      | The catalog module with the `TemporalWorkflow` kind and its JSON schema                                                                                                                                                                                                                         |                             |

The query classes in `services/` each cover one kind of read:

| Class                    | Holds                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EntityWorkflowSources`  | Entity context, the search filter of an entity's workflows, workflow sources and the namespace checks                                                               |
| `WorkflowHistoryReader`  | The events of one run, for the classes that build on them                                                                                                           |
| `WorkflowListQueries`    | The workflows of an entity and of a namespace, statistics, the overview of workflow types, schedules and the progress of runs in a list                             |
| `WorkflowQueries`        | One workflow: details, membership of an entity, history, graph, result, queries and message definitions                                                             |
| `CatalogWorkflowQueries` | What joins workflows with catalog entities: the entity links of a run, the message definitions of its entity, the overview of entities, the runs of one workflow ID |

`EntityWorkflowSources` is used by `WorkflowHistoryReader`, `WorkflowQueries`
and `WorkflowListQueries`, and `WorkflowHistoryReader` by `WorkflowQueries`
and `WorkflowListQueries`;
`CatalogWorkflowQueries` uses `WorkflowQueries` and `WorkflowListQueries`.
None of them depends on a class that uses it. The access service uses
`EntityWorkflowSources` and `WorkflowQueries`; `CatalogWorkflowQueries` and
`ScheduleOwnership` (which schedules a caller may operate) are the two
classes that call the access service, and the router uses all of them. The
optional LLM inspection adapters and views live in the companion modules
`plugins/temporal-backend-module-llm` (backend) and `plugins/temporal-module-llm`
(frontend).

The graph of a run is built in three files of `services/`: `graphSteps.ts`
groups the events into steps, `graphProgress.ts` reads where the run is
(the counts and the current step) and `graph.ts` adds the arrows, the event
groups and any registered `TemporalGraphEnricher` extensions. The progress of
a run in a list reads the first two only (`buildWorkflowProgress`), without
payloads.

The classes are plain; there are no repository interfaces or DI container
inside the plugin. `plugin.ts` creates them and wires them together, and
mounts the routes that change workflows (`createControlRouter`) unless
`temporal.control.enabled` is false. Every call to Temporal is made in
`repositories/`: `services/` are given the repositories and import only
their types.

The module contracts live in `plugins/temporal-node/src/alpha.ts`:
`TemporalAccessService` (`temporalAccessServiceRef`),
`TemporalHistoryStepsService` (`temporalHistoryStepsServiceRef`), and
`TemporalGraphExtensionPoint` (`temporalGraphExtensionPoint`).

## HTTP API spec

`plugins/temporal-backend/src/schema/openapi.yaml` (OpenAPI 3.1, where the
Backstage tooling looks for it) describes every route under `/api/temporal`,
including the definition route of the Zigflow backend module and the model-call
route of the LLM backend module. Change it together with the routes and the
types in `plugins/temporal-common`:

- `yarn lint:openapi` lints it with the Backstage rules
  (`backstage-repo-tools repo schema openapi lint --strict`) and validates it
  (`package schema openapi validate`).
- `src/schema/openapi.test.ts` compares the routes the routers mount with the
  operations of the spec, and `x-temporal-control` with the routes of
  `createControlRouter`; the Zigflow module has the same test for its route.
- The route tests send their requests through the validating proxy of
  `@backstage/backend-openapi-utils` (`withOpenApiValidation` in
  `src/__testUtils__/openapi.ts`): a status code or response field that the
  spec does not describe fails the test. The proxy does not inspect the
  request when the response is 400, so it cannot catch a check the program
  makes that the spec omits. `src/schema/openapiReconciliation.test.ts`
  compares the two sides: `createValidatedOpenApiRouter` is the spec's
  judgement, and each case checks that an invalid request is rejected by the
  spec and by the plugin with 4xx, and that a valid request is accepted by
  both. Requests to paths that are not in the spec (other plugins, routes
  that are switched off) go to the test backend directly.

The routers are plain Express routers; nothing is generated from the spec.

## Layout baselines

Graph layout tests guard against unintended layout or arrow-routing regressions with four baselines:

- `plugins/temporal/src/components/graph/layoutBaseline.ts` — expected node positions, box sizes, graph dimensions, wrapping and row gaps for non-framed LR and TB graphs, verified by `eventGroups.test.ts`. Generated by running `layout.ts` from commit `58296d1` (before event-group frames) against the installed `@dagrejs/dagre` and current `steps` helpers.
- `plugins/temporal-module-zigflow/src/components/definition/definitionLayoutBaseline.ts` — expected node positions, box sizes and overall dimensions for the Zigflow `TB` definition graph of `test-fixtures/definitions/every-task.yaml`, verified by `definition.test.ts`.
- `KNOWN_PROBLEMS` in `plugins/temporal/src/components/graph/frameEdge.test.ts` — upper bounds on problems introduced by row alignment, spread-turn crowding and stacked loops across 150 seeded cases.
- `KNOWN_PREEXISTING_THROUGH_BOXES` in `plugins/temporal/src/components/graph/frameEdge.test.ts` — absolute upper bounds on arrows already running through boxes before row alignment (`lineUpRows = false`) across the same 150 seeded runs and graphs.

When making an intentional change to graph layout:

1. **Unframed layout (`layoutBaseline.ts`):** run `node scripts/layout-baseline.mjs` to regenerate the baseline. If you intentionally changed unframed layout behavior itself (rather than only upgrading `@dagrejs/dagre`), update `COMMIT` in `scripts/layout-baseline.mjs` to the new reference commit (or generate from current `layout.ts`) and note that in the script comment.
2. **Zigflow definition layout (`definitionLayoutBaseline.ts`):** run `node scripts/zigflow-layout-baseline.mjs`.
3. **Explain and show the change:** state in the pull request description **what** changed in the layout and **why**, and attach **before and after screenshots**.
4. **If randomized counts increase:** when a change raises `KNOWN_PROBLEMS` or `KNOWN_PREEXISTING_THROUGH_BOXES`, inspect the added hits and weigh the trade-off. Document them as known limits in the pull request description and raise the bound only if the trade-off is worthwhile — do not automatically add another layout rule just to push randomized seed counts back down.

## Comments

1. A comment says why. It does not say what the code already shows.
2. A comment does not keep a change history. Words such as "now",
   "no longer" and "as before", and issue numbers, belong in the commit
   message and the changeset.
3. When you change a function or a type, read its comments in the same pass.
   A comment that does not match the code is a defect, not a small issue.
4. When you remove a feature, search for its name, and change the comments,
   the READMEs and the descriptions in the OpenAPI spec that mention it.

## Writing docs

Documentation uses the shared [Glossary](docs/glossary.md)
([繁體中文](docs/zh-TW/glossary.md)). English is the primary version;
Traditional Chinese translations live under `docs/zh-TW/`.

AI coding assistants and contributors can also read the repository's two
documentation skills:

- [`.claude/skills/asd-ste100-docs/SKILL.md`](.claude/skills/asd-ste100-docs/SKILL.md) — bilingual ASD-STE100 style rules and mode selection (`Strict` vs `Plain`).
- [`.claude/skills/plugin-docs/SKILL.md`](.claude/skills/plugin-docs/SKILL.md) — layered documentation layout, Excalidraw SVG standards, npm README rules, and verification commands.

### Style rules

Write English documentation by ASD-STE100 principles:

- Procedural sentences: at most 20 words.
- Descriptive sentences: at most 25 words.
- Use active voice.
- Do not use `etc.`. List every item, or link to the complete list.

Write Traditional Chinese documentation by the same principles:

- Procedural sentences: at most 30 units.
- Descriptive sentences: at most 40 units.
- Counting rule: each Chinese character counts as 1 unit; each English word,
  number or code identifier counts as 1 unit; punctuation does not count.
- Do not end lists with open-ended markers (`等` or `之類`).

Both languages share these rules:

- Use one word for one meaning. Follow the glossary for every term.
- Write one fact or one action per sentence.
- Keep one topic per paragraph, with at most 6 sentences.
- Use a list for three or more parallel items.
- Put the condition before the action.
- Use a numbered list for steps, with one action per step.
- Keep UI labels, config keys, paths, commands and identifiers verbatim in
  backticks or bold text.

### Code tour pages

The [Code tour](docs/code-tour/README.md)
([繁體中文](docs/zh-TW/code-tour/README.md)) covers the core plugin, optional
module families, and test/CI gates in focused perspectives. Each page answers
one question and locates code by `path#symbol` (for example,
`plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`). Treat
line numbers as references for the cited commit only.

Start each code tour page with three metadata items: covered paths, reference
commit SHA and reading depth (`line-by-line` for authorization, credentials,
allowlists and public interfaces; `structure` for domain logic; `behavior` for
layout geometry). Follow this seven-section template:

1. **Question**: one sentence stating the question this page answers.
2. **Summary**: 3 to 5 sentences giving the direct answer first.
3. **Narrative**: one concrete scenario traced from start to finish.
4. **Diagram**: one SVG in `docs/images/` (Traditional Chinese in
   `docs/zh-TW/images/`). Do not use Mermaid. Label each box with
   `path#symbol` and number each arrow.
5. **Step-by-step**: follow the diagram numbers. For each step, state what it
   does, why it exists and where it lives.
6. **Rules**: table of invariants for this perspective and the test that guards
   each one. Write "No test" when no test covers a rule.
7. **Related**: links to the glossary and related code tour pages.

To create or update a code tour page:

1. Read every file under the page's covered paths on `main`.
2. Verify that every `path#symbol` reference exists and matches the current
   behavior and tests.
3. Write or update the page using the seven-section template and the style
   rules above.
4. Update the matching SVG diagram when the control flow or symbols change.
5. Run `yarn check:docs` (and `yarn check:docs:selftest`) along with the other
   local checks before opening a pull request. CI runs the same reference check
   on every pull request.

### User guide screenshots

Recapture user guide screenshots before each release using the Playwright
script in `e2e-tests/user-guide-screenshots.test.ts` at `1920 × 1080` in light
theme against the smoke environment, then refresh the SVG overlays:

```sh
APP_CONFIG_temporal_control_pauseEnabled=true \
  APP_CONFIG_temporal_codec_endpoint=http://localhost:8888 \
  CAPTURE_USER_GUIDE_SCREENSHOTS=1 SMOKE_APP=app yarn test:e2e e2e-tests/user-guide-screenshots.test.ts
node scripts/update-user-guide-overlays.mjs
```

The script starts one `ug-ticket-*` workflow for the dialogs and terminates it
at the end of the run, so a recapture leaves nothing running. The Approvals
screenshots (`ug-18-*`) use the `example-approval-*` run of the example worker
and open the drawer without sending a decision.

Six screenshots need data or settings that `yarn workspace example-worker start`
does not create. The capture script skips them when the data is missing, and
the overlay script then keeps their old screenshot, lists them, and exits with
code 1. Prepare the data first, or pass `--allow-missing` to accept the old
screenshots:

| Screenshots                                      | Data the script looks for                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ug-09-event-groups`, `ug-09-event-groups-tab`   | A `groupLoop` run whose workflow ID starts with `example-event-groups-loop`. The `groupLoop` workflow is in `scripts/record-fixtures/sdk-1.25/event-groups/workflows.js`; run it on a worker and start it with that ID.                                                                                                                                   |
| `ug-12-schedules-list`, `ug-12-schedule-actions` | A Temporal Schedule in the default Namespace that starts `orderWorkflow` on the `backstage-example` task queue, so it shows on the Temporal tab of `example-orders`. Create it with `temporal schedule create`.                                                                                                                                           |
| `ug-16-undecodable-payload`                      | A run whose workflow ID starts with `example-encrypted-payload` and whose start input uses the `binary/encrypted` encoding (a codec that encrypts, as in the `codec-loop` scenario of `scripts/record-fixtures/sdk-1.25/event-groups/record.mjs`).                                                                                                        |
| `ug-17-codec-decoded`                            | A run whose workflow ID starts with `example-codec-`, and Backstage started with `APP_CONFIG_temporal_codec_endpoint=http://localhost:8888`. `yarn workspace example-worker codec` starts that run and keeps the Codec Server running until Ctrl+C. It only decodes its own key ID, so `ug-16-undecodable-payload` stays undecodable in the same capture. |

The two slots of the Scaffolder page, `ug-14-scaffolder-picker` and
`ug-14-scaffolder-task`, have no screenshot: the development app has no
Scaffolder, so the capture script skips the picker and does not capture the
task page. The slots stay empty.

The script writes JPEG files (`docs/images/user-guide/<id>.jpg`, quality 85).
They are not committed: the update script embeds each one in its
`docs/images/user-guide/<id>.excalidraw.svg`, and the pages show only these
SVG files. Keep numbered callouts in the SVG overlays rather than baking them
into the screenshots; callout positions stay as they are. Edit an overlay
with the Excalidraw editor (for example the Excalidraw extension for VS Code)
and keep the `.excalidraw.svg` format, so the drawing stays editable.

## Git hooks and boundary checks

The `pre-commit` hook runs `scripts/check-boundaries.mjs` on the staged changes,
plus [gitleaks](https://github.com/gitleaks/gitleaks) when it is installed. The
`commit-msg` hook checks the commit message. CI runs the same checks on every
pull request.

The boundary check rejects local file system paths, private keys, access tokens
and private package registries. You can add your own terms, one per line, in
`~/.config/boundary/denylist.txt` or the `BOUNDARY_DENYLIST` environment
variable. Never commit that list.

Please commit with your GitHub noreply email address.

## License

By contributing you agree that your contributions are licensed under the
[Apache License, Version 2.0](LICENSE).
