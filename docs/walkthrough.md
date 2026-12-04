# Walkthrough

English | [繁體中文](zh-TW/walkthrough.md)

Terminology follows the [Glossary](glossary.md).

This guide takes you through the plugin on your own machine, with the
development app and the example worker of this repository. It answers: what do
the screens show, and what happens when you operate a workflow? Allow about two
hours. You will meet the core Temporal concepts and every screen and operation
of the plugin, and you will know where to look when something is wrong. Each step
says what to look at and why.

Need step-by-step instructions for a single task instead? Use the task-based
[User guide](user-guide/README.md). Follow this walkthrough when you have about
two hours to run every screen and operation end to end.

Everything here uses only what is in this repository: the development apps
(`packages/app`, `packages/app-next`, `packages/backend`), the example worker
(`packages/example-worker`), the catalog entities in `examples/entities.yaml`
and, optionally, the Docker Compose file in `examples/`. Where a step needs
Docker, it says so and is optional.

- [0. Before you start](#0-before-you-start)
- [1. Start the environment](#1-start-the-environment)
- [2. Find workflows in the catalog](#2-find-workflows-in-the-catalog)
- [3. Read a run](#3-read-a-run)
- [4. Operate running workflows](#4-operate-running-workflows)
- [5. Long workflows, child workflows, large data](#5-long-workflows-child-workflows-large-data)
- [6. Workflow definitions in YAML (optional)](#6-workflow-definitions-in-yaml-optional)
- [7. AI workflows (experimental shape)](#7-ai-workflows-experimental-shape)
- [8. The Temporal side](#8-the-temporal-side)
- [9. Automated checks and clean-up](#9-automated-checks-and-clean-up)
- [What you should be able to do afterwards](#what-you-should-be-able-to-do-afterwards)

## 0. Before you start

Read, in about 20 minutes, the [Temporal primer](temporal-primer.md) up to
"Core concepts". You only need the difference between Workflow Type, Workflow
Execution, Event History, Activity, Signal, Query, and Update. The rest comes from
doing. [From Temporal concepts to the plugin](concepts-to-plugin.md) is the
reference to keep open.

You need Node.js 22 or 24, Yarn 4 through Corepack, and the
[Temporal CLI](https://docs.temporal.io/cli) for a local Temporal server (or
Docker, see the [Development section of CONTRIBUTING.md](../CONTRIBUTING.md#development)). The
whole setup is a Temporal development server, a Backstage backend and frontend,
and a worker. It is light enough for a laptop, but do not run it next to heavy
builds.

## 1. Start the environment

1. Install the dependencies:

   ```sh
   corepack enable
   yarn install
   ```

2. Start a Temporal development server, with the search attributes the plugin and
   the example worker use:

   ```sh
   temporal server start-dev \
     --search-attribute BackstageEntityRef=Keyword \
     --search-attribute BackstageInitiator=Keyword \
     --search-attribute ApprovalPending=Bool
   ```

   It listens on `localhost:7233`, which is what `app-config.yaml` expects. Its
   Web UI is on <http://localhost:8233> by default. The development config links
   to `http://localhost:8080`, so set `TEMPORAL_UI_URL=http://localhost:8233` for
   the next command if you want **Open in Temporal UI** to work.

3. In a second terminal, start the app and the backend (`yarn start:next` starts
   the new frontend system app instead):

   ```sh
   yarn start
   ```

   Open <http://localhost:3000> and sign in as the guest user. The backend is on
   <http://localhost:7007>. The development backend allows every permission (the
   allow-all policy), so every button works.

4. In a third terminal, start the example workflows:

   ```sh
   yarn workspace example-worker start
   ```

   It starts a set of workflows for the `example-orders` component on the
   `backstage-example` task queue (successful, failed, running, retries, a
   timer, a child workflow, Continue-As-New, loops and so on) and prints their workflow
   IDs. They look like `example-order-<suffix>`, where the suffix is the start
   time in base 36.
   The command runs a worker until the finished ones complete, sends one
   `comment` signal to the approval workflow, waits for the deployment workflow to
   get a retrying activity, and then exits, after a few tens of seconds. The deployment
   and approval workflows stay open.

5. Signals, updates, queries and workflows started from Backstage need a worker
   that keeps polling. Keep this running in the third terminal (or a fourth) until
   you finish:

   ```sh
   yarn workspace example-worker serve
   ```

**What to look at:** the IDs printed in step 4, and that the command ends with
`deploymentWorkflow is running: …`. The next steps use them.

**Why:** the plugin only reads Temporal and sends it commands. It does not run
workflow code. The worker does. Without a worker, workflows do not advance and
operations that need a handler (update, query) time out.

## 2. Find workflows in the catalog

1. In Backstage, open **Catalog**. The list starts with the kind **Component**
   and shows the titles of the entities: **Example checkout service**,
   **Example orders service** (the entity `example-orders`) and `example-website`,
   which has no title. Set the kind filter to **TemporalWorkflow** to see the five
   workflow entities, for example **Example order workflow** and **Example ticket
   workflow**. One entity is one Workflow Type. (**Example order jobs** is a
   `Resource` and appears under that kind.)
2. Open **Example order workflow**. Its **Overview** has a **Workflow type** card
   with the workflow type, task queue and namespace, and an **Open in Temporal UI**
   link. The tabs are **Overview**, **Temporal** and **Definition**.
3. Open **Example checkout service** and its **Temporal** tab. The entity lists
   `example-order-workflow` and `example-payment-workflow` in `spec.dependsOn`, so
   the tab shows a **Workflow types** card with both, and the executions of both,
   together with those matched by the entity's own annotations.
4. Compare with `example-website`, which has no Temporal annotations and no
   dependency: it has only the **Overview** tab. **Example order jobs** is a
   `Resource`, not a component, and still has a **Temporal** tab with only the
   order workflows: the plugin does not depend on the entity kind.

**Why:** the plugin finds "the workflows of this entity" from a `TemporalWorkflow`
entity or from `temporal.io/*` annotations. Open `examples/entities.yaml` next to
the UI to see the YAML behind each of these.
See [concepts](concepts-to-plugin.md#what-the-plugin-adds).

## 3. Read a run

Open **Example orders service** and its **Temporal** tab. It lists **Workflow
executions**.

![The Temporal tab of a component: a table of workflow executions with status, workflow ID, run ID, type, progress, start time and duration.](images/entity-tab.png)

1. **The list.** Look at the status (Completed, Failed, Running), the times and the
   progress column: the current step, or the step where it failed (for example
   `0 steps done · Waiting for approval · times out in 23h 58m`, or
   `0/1 steps · Failed at chargeCard`). Try the status filter and **Show all runs**.
   The URL changes with them, so the browser's back button returns to the same page.
2. **A failed run.** Open `example-payment-…`. The header shows the Workflow ID,
   the Run ID, the status and where it stopped (`Failed at chargeCard`). In the
   **Steps** graph the failed box is red. Select it to see, in the panel on the
   right, the failure type and message (`CardDeclined`, `Card ending 4242 was
declined`), the attempt, the input and the output. The cause chain of the
   workflow's own failure (`PaymentFailed` caused by the activity failure caused
   by `CardDeclined`) is on the **Details** tab, under **Failure**.

   ![The details page of a failed run: header, step graph and the step panel with the error.](images/details-graph.png)

3. **Retries, parallel steps, a timer, a child.** Open `example-fulfillment-…`.
   Two activities (`pickItems`, `printLabel`) run in parallel, so the graph has two
   branches. `bookCourier` shows `×3`: it failed twice and succeeded on the third
   attempt. A **Timer 2s** box follows (the workflow sleeps while the Temporal server
   keeps the time), then a child workflow box, `notifyCustomerWorkflow`.
4. **Timeline.** On the same run, open the **Timeline** tab. Each activity has a
   light bar (waiting for a worker, including earlier attempts and the retry
   backoff) and a solid bar (the run that completed). Hover for times, and drag
   across the chart to zoom.
5. **Events.** The **Grouped** view collapses the events of each step. **Raw** is
   the Event History as recorded (`WorkflowExecutionStarted`,
   `WorkflowTaskScheduled`, `ActivityTaskScheduled`, …). Turn on **Show workflow
   tasks** to see the internal events that are hidden by default.
6. **Details.** Look at the search attributes (`BackstageEntityRef` is how the
   plugin finds the workflow's entity), the memo and, for a running workflow,
   **Pending activities**. `example-deployment-…` has an activity, `waitForUpstream`,
   that keeps retrying.
7. **Compare.** Press **Open in Temporal UI** to see the same run in the Temporal
   Web UI (this needs `TEMPORAL_UI_URL` from step 1.3).

**Why:** every screen is computed from one Event History. If you can match the raw
events to the boxes, you understand
[the event history and replay](temporal-primer.md#what-an-execution-looks-like-in-the-event-history).

## 4. Operate running workflows

These steps need the worker from step 1.5 and use the operations that change
workflows, which are on in the development apps (`temporal.control.enabled`
is not set).

The page of a running workflow reloads every ten seconds while its browser tab is in
front. The **Auto refresh** switch turns that off. The **Raw** events are the
exception: they load when opened and again when you press **Refresh** (or finish an
action), or when the page moves to another run, not by the automatic reload. The **Refresh** button stays
locked until its reload has ended and at least a second has passed, so pressing it
repeatedly sends one request.

1. **A workflow that waits for approval.** Open `example-approval-…` (status
   Running). The progress column says **Waiting for approval · times out in …**:
   the workflow was started with the search attribute `ApprovalPending` set to
   true, and the plugin turns it into this text
   ([details](concepts-to-plugin.md#the-pending-search-attribute-convention)). The
   graph already has a `comment` Signal step: the command of step 1.4 sent one.
   - Press **Signal…**, keep the name `comment` and send the argument `"looks fine"`.
     The dialog says `Signal comment sent`, and the graph gains a second Signal
     step.
   - Press **Update…**. The name `approve` is filled in and the form opens from
     the entity's input schema. **Approved by** is filled with the signed-in
     user (`user:default/guest`, read-only via `userField`), and **Note** is
     optional. Send the update: the dialog shows `Update approve done` and the
     result (`{"approvedBy":"user:default/guest"}`). The graph gains an Update
     step, the Timer 24h box is marked **Canceled** (the wait ended before the
     timer did), and the workflow completes. (If a caller sends `approve`
     without an `approvedBy` string, the workflow's validator rejects it with
     `approver is required` and leaves **no** trace in the event history.)
2. **A support ticket.** Open the **Example ticket workflow** entity, its
   **Temporal** tab, and press **Start workflow**. The dialog says `Starts
ticketWorkflow on task queue backstage-example` and the input is prefilled from
   the entity's `spec.exampleInput`. Press **Start**. The new run opens
   (`ticketWorkflow-<suffix>`) and says **Waiting for an external event (signal or
   update)**.
   - **Signal…** `addNote`: the dialog shows a form (**Note**, prefilled with
     `Called the customer`) from the entity's input schema.
   - **Query…** `state`: the result shows the title, the priority, the notes and
     the status. A query changes nothing and leaves nothing in the history.
   - **Update…** `setPriority` with `"high"` returns `{"previous":"normal","priority":"high"}`.
     With `"urgent"`, the validator rejects it (`priority must be one of low,
normal, high`).
   - The **Escalate** button comes from a custom action registered in the
     development backend (`packages/backend/src/escalateAction.ts`). See
     [Extension points](architecture.md#extension-points). It asks `Raise the
priority of this ticket to high?` and then sets the priority to high.
   - Send the `close` signal: the workflow completes.
3. **Cancel and Terminate.** Start two more tickets with **Start workflow** (they
   run until closed). Press **Cancel** on one and confirm (**Cancel workflow**):
   the workflow gets the chance to react. This one has nothing to clean up, so its
   status becomes **Canceled**. Press **Terminate** on the other: a reason is
   required. After the confirmation the status is **Terminated**, the summary says
   `Stopped at: Terminated: <your reason>`, and the reason is also under **Failure**
   on the **Details** tab.
4. **Pause and Unpause (optional).** Pause requires Temporal Server 1.30 or
   later with `frontend.WorkflowPauseEnabled` enabled, plus
   `temporal.control.pauseEnabled: true` in `app-config.yaml`. Start a running
   ticket workflow, press **Pause** with an optional reason, and confirm. The
   status changes to **Paused**, and Temporal stops dispatching new tasks for
   that run. Press **Unpause** to resume it.
5. **Rerun.** Open a closed run and press **Rerun**, then confirm: a new workflow
   starts with the same input, type and task queue under a new Workflow ID
   (`<old ID>-rerun-<suffix>`), and opens.
6. **Who did it.** In the Temporal Web UI, the history events of these operations
   show the identity `backstage:user:default/guest`.

![The Terminate dialog.](images/controls.png)

**Why:** Signal, Update, Cancel, Terminate, Pause, and Unpause are written to the
event history. Query is not. In production you write a permission policy,
because the development backend allows everything. See
[Permissions](reference/permissions.md#permissions) and
[How it works](how-it-works.md#figure-1-one-request-through-the-layers).

## 5. Long workflows, child workflows, large data

1. **Continue-As-New.** The example worker starts `pollWorkflow`, which continues
   as new three times. Open its row: the header says `Run 4 of 4` with an ⓘ that
   explains it, and a link **← Run 3** goes to the run before. The earlier runs
   have the status **Continued as new**. Turn on **Show all runs** on the list to
   see all four.
2. **Child workflows.** In `example-fulfillment-…`, select the child workflow box
   (`notifyCustomerWorkflow`): the step panel shows its input and output, and its
   **Workflow** field links to the child's own details page.
3. **Large payloads (optional, needs Docker).** Temporal can store large payloads
   in S3 and keep only a reference in the history. The plugin does not read the
   bucket, so only the worker needs the S3 settings. The app and the backend keep
   running. The [Development section of CONTRIBUTING.md](../CONTRIBUTING.md#development)
   lists the same commands. Here they are numbered:

   1. Stop the worker from step 1.5 (Ctrl+C). Keep the Temporal development
      server and `yarn start`.
   2. In the terminal for the worker, set the variables for a local RustFS:

      ```sh
      export PAYLOAD_S3_ENDPOINT=http://localhost:9100 PAYLOAD_S3_BUCKET=temporal-payloads
      export PAYLOAD_S3_ACCESS_KEY=dev-access PAYLOAD_S3_SECRET_KEY=dev-secret-key
      ```

   3. Start RustFS:
      `docker compose -f examples/docker-compose.rustfs.yaml up -d`.
   4. Run `yarn workspace example-worker start` with the same variables. It creates
      the bucket, starts a fresh set of workflows, now including `reportWorkflow`,
      and stores payloads above 128 KiB in S3. When it has exited, run
      `yarn workspace example-worker serve` with the same variables if you want to
      operate workflows again.

   Open `example-report-…` and select `buildReport`, `summarizeReport` and
   `renderChart`. The output shows **Stored in External Storage**, the size, the
   location (`s3://temporal-payloads/…`) and the SHA-256, each with a copy button,
   and no content: the plugin does not read the objects. To get an **Open** link
   next to the location, set `temporal.externalStorage.objectUrl` (see
   [Large payloads](reference/configuration.md#large-payloads-external-storage)
   in the configuration reference) and restart the backend. Stop RustFS when you
   are done
   (`docker compose -f examples/docker-compose.rustfs.yaml down -v`, with the
   variables set).

   ![The step panel for buildReport: output stored in External Storage, with size, an s3:// location, a SHA-256, copy buttons and an Open link. The plugin does not show the stored content.](images/external-storage.png)

**Why:** the event history has a size limit, so long workflows continue as new and
big payloads go outside. See the primer's
[long-running workflows](temporal-primer.md#long-running-workflows).

## 6. Workflow definitions in YAML (optional)

The YAML examples run in [Zigflow](https://github.com/zigflow/zigflow), which needs
Docker. Follow the [Development section of CONTRIBUTING.md](../CONTRIBUTING.md#development)
to start the Zigflow container and run `yarn workspace example-worker zigflow` (it
starts two runs of the YAML workflow: one completes, one fails because nobody sends
`paymentReceived`). Then open the **Example YAML order workflow** entity and its
**Definition** tab. Above the YAML it says `./workflows/order-fulfillment.yaml`,
its size and the number of tasks:

1. The YAML (`examples/workflows/order-fulfillment.yaml`) is on the left, its
   graph on the right. Select a box and its lines are marked and scrolled to.
   Select a line and the innermost task is selected.
2. **Show a run** is a choice that starts at `No run` and lists the recent runs
   (`Completed · example-yaml-order-…`, `Failed · example-yaml-unpaid-…`). Choose
   one: each box takes the colour of what happened (a task that ran more than once
   says how many times), and **Open the run** goes to its details page.
3. Compare with **Example order workflow**, written in code: its Definition tab
   says `This workflow is written in code` and links to the source (**View the
   file**) from its annotations.

![The Definition tab: the YAML next to its graph.](images/definition.png)

The tab belongs to two optional packages. See
[Workflow definitions](reference/screens-and-features.md#workflow-definitions).

## 7. AI workflows (experimental shape)

The example worker starts fake AI workflows that call no model. Model calls use
the activity type and payload shape of the Vercel AI SDK integration. The
development apps already install the two optional LLM modules
(`@kwkevinchan/backstage-plugin-temporal-backend-module-llm` and
`@kwkevinchan/backstage-plugin-temporal-module-llm`), so model steps and the
**LLM** panel appear without extra configuration. In production, install both
optional packages to enable this view. See
[Install optional modules](user-guide/04-install-optional-modules.md) and
[LLM steps](reference/screens-and-features.md#model-calls-and-tool-calls).

1. **LLM steps.** Open `example-agent-…`. Each model call (`invokeModel`,
   with the model, the tokens and the number of tools) is a box with its
   tools next to it. One tool (`read_file`) retries. Select a model call: the
   panel shows the input, the
   thinking, the output, the tool calls and the usage.
   `mixedAgentWorkflow` mixes ordinary activities, model calls, parallel
   tools and a child workflow.

![A step graph of a Vercel AI SDK model-call run: fake-reasoner boxes with token counts, and tool calls (search, glossary, read_file) linked beside them.](images/llm-graph.png)

![The LLM panel of a model call: input, expanded thinking, output, tool calls and token usage.](images/llm-panel.png)

**Why:** Temporal only sees a series of activities. The official AI
integrations write a known payload shape, and the plugin's adapters read it.
See [LLM steps](reference/screens-and-features.md#model-calls-and-tool-calls).

Workflows that group their steps with Temporal Event Groups (server 1.32 or
later) get a box per group, without a setting: the graph nests the
boxes and can stack the rounds of a loop when they are expanded. A signal
received in a round is drawn inside that round's frame, under the main
steps. The **Event Groups** tab and the timeline list the groups (the
timeline has **Expand groups** and **Collapse groups**). The example worker
does not use Event Groups yet. See [Event groups](reference/screens-and-features.md#event-groups).

![A step graph with a loop of three stacked child groups; in round 2 a hint signal group with notify sits inside the round frame, under the main steps.](images/event-groups.png)

![The Timeline tab with group rows and the Expand groups and Collapse groups buttons.](images/timeline.png)

2. **Approvals inbox (`/temporal-approvals`).** Open **Approvals** from the
   sidebar to inspect pending runs whose `TemporalWorkflow` declares
   `spec.approval`, filter by **Awaiting my approval** or **Initiated by me**, and
   approve or reject from the right drawer. The `example-approval-…` run is
   listed there: its entity `example-approval-workflow` declares
   `spec.approval` with the approvers `group:default/guests`, the guest user's
   group. See
   [Task 18: Approve or reject workflows](user-guide/18-approve-workflows.md).

![The Approvals page filtered by Awaiting my approval, with the pending example-approval run and its Review button.](images/user-guide/ug-18-approvals-list.excalidraw.svg)

![The ApprovalDrawer of the example approval run: Approvers, the request summary, and the Reject form with Reason and the read-only Rejected by field.](images/user-guide/ug-18-approval-drawer.excalidraw.svg)

3. **Browser-side Codec Server decoding (optional).** If your Temporal workers
   encrypt payloads with a Payload Codec, set `temporal.codec.endpoint` in
   `app-config.yaml` and configure CORS on your Codec Server so encrypted step
   inputs, outputs, and Query/Update results decode lazily in the browser. See
   [Task 17: Decode encrypted payloads with a Codec Server](user-guide/17-configure-codec-server.md).
   To try it here, run `yarn workspace example-worker codec` (a local Codec
   Server on port 8888 and one encrypted run, `example-codec-…`) and restart
   Backstage with `APP_CONFIG_temporal_codec_endpoint=http://localhost:8888`.

![The step panel of reserveStock in the encrypted example-codec run, with the Input and Output decoded by the Codec Server.](images/user-guide/ug-17-codec-decoded.excalidraw.svg)

## 8. The Temporal side

With the CLI (the same server, `localhost:7233`):

```sh
temporal workflow list
temporal workflow list --query "BackstageEntityRef='component:default/example-orders'"
temporal workflow show --workflow-id <a workflow ID from step 1>
```

The events of `workflow show` match the **Raw** events one to one. The lists do not
match exactly, and that is expected. The plugin asks Temporal for the executions of
the entity's task queue and workflow types, or with the entity in the
`BackstageEntityRef` search attribute, and, unless **Show all runs** is on, leaves
out runs that continued as new
(`ExecutionStatus != 'ContinuedAsNew'`): one row per workflow. The CLI lists every
run. Each batch of example workflows has five runs that continued as new
(`pollWorkflow` three, `longRefineWorkflow` two), so until you turn on **Show all
runs** the CLI lists five more executions per batch than the plugin does. The
numbers also grow with every batch you started and every ticket you ran.

## 9. Automated checks and clean-up

The repository's Playwright smoke tests walk many of these screens and save a
screenshot of each step (`yarn test:e2e`, or `yarn test:e2e:next` for the new
frontend system app, see the
[Development section of CONTRIBUTING.md](../CONTRIBUTING.md#development)). They
need `npx playwright install chromium`.

To clean up, stop each process with Ctrl+C. If you started them, stop the Zigflow
container (`docker rm -f zigflow`) and the RustFS compose project (`docker compose -f
examples/docker-compose.rustfs.yaml down -v`, with the `PAYLOAD_S3_*` variables
set). A development Temporal server keeps
its data in memory unless you gave it a database file, so stopping it forgets the
workflows.

## What you should be able to do afterwards

- [ ] Say how Workflow Type, Workflow Execution and Run ID differ and point at
      each on a screen.
- [ ] Find the failed step, its error and its attempts in the graph.
- [ ] Find the scheduled, started and completed events of one activity in the raw
      events.
- [ ] Send a signal, a query and an update, and say which of them are recorded in
      the history.
- [ ] Explain the difference between Cancel and Terminate.
- [ ] Move between the runs of a Continue-As-New chain and open a child workflow.
- [ ] Explain why a workflow shows **Waiting for approval**.
- [ ] Find the same workflows with the Temporal CLI.

For single-task lookup after this walkthrough, use the
[User guide](user-guide/README.md). Back to [the documentation index](README.md).
