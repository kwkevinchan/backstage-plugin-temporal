# Screens and features reference

Detailed behavior of the Temporal page, workflow details, model calls, Event Groups, Zigflow YAML definitions, undecodable payloads, Schedules, and Scaffolder templates. Terminology follows the [Glossary](../glossary.md).

## The Temporal page

Steps: [Screen tour](../user-guide/05-screen-tour.md) and [Find a workflow execution](../user-guide/06-find-a-workflow.md).

The **Temporal** page (`/temporal`) has two tabs. The tab is in the URL
(`?tab=executions`). Without it, the page opens on **Workflows**.

- **Workflows** lists the `TemporalWorkflow` entities of the catalog, by
  name, 25 to a page. A row shows the workflow (title and description), its
  owner and system, the numbers below, the latest run, the mean duration of
  the last 50 runs, and the last failure of the last 7 days. A click opens
  the entity. Lifecycle, namespace and task queue, the entities that use
  the workflow (`dependencyOf`) and tags are optional columns (**Columns**).
  The filters are owner, system, lifecycle and name. The owner is **My
  teams** by default, the groups of the signed-in user (all owners for a
  user of no group). The rows come from the catalog. Entities whose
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
are. The latest run and the mean duration come from the 50 most recent runs.
Runs that continued as new are left out, as in the run lists.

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
them. A call that has started also has its own 15 seconds, so a row can take
up to about 30 seconds. At the default rate an uncached page of 25 rows needs
10 to 15 seconds to load (50 to 75 calls at 5 per second). Rows whose calls do
not start within 15 seconds show `Temporal did not answer in time`, although
no call to Temporal was made for them. The backend writes one warning for
each request that has such rows. The result is kept for 60 seconds by
namespace and visibility query. The permission is checked on every request.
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

Steps: [Inspect workflow progress and failed steps](../user-guide/07-inspect-progress-and-failures.md).

The details page of a run shows, from top to bottom:

- a header: the workflow ID and the run ID, with the actions on the right
  (controls, your own actions, the link to the Temporal UI, a refresh
  button and, for running workflows, **Auto refresh**). Below a line, the
  fields in a grid: status, where the run is now (what it waits for, or the
  step it failed at), the run of the execution chain (`Run 2 of 3`, with
  links to the run before and after and an explanation of continue-as-new),
  workflow type, duration and start time. Running workflows reload every
  ten seconds while the tab is in front. The step graph is fetched at least
  once a minute and whenever the run changes (new events, another status or
  run, or changed pending activities). A heartbeat alone does not trigger a
  fetch.
  The **Auto refresh** switch turns this off. The **Raw** events are the
  exception: they are loaded when opened and again when you press **Refresh**
  or finish an action (or the page moves to another run), not by the
  automatic reload.
- the step graph: one box per step and arrows between them, each ending in a
  small arrowhead of the arrow's color. Colors follow
  the status, running steps pulse, waiting steps are dashed, retried
  activities show their attempt (`×3`), and a child workflow links to its own
  details. Arrows take the color of the kind of step they lead to, the same
  hues as the boxes but strong enough to read against the background. Start,
  end and wait stay gray. The moving arrow into a running step and the dashed
  arrow of a tool call keep their own colors. The graph can be zoomed, panned
  and fitted to the view. Selecting a step opens a panel with its input,
  output, error, attempts and events.
- tabs: **Steps** (a table of the steps), **Timeline** (see below),
  **Events** (grouped by step, or the raw history), **Details** (the summary table, failure, pending activities,
  search attributes and memo), and one tab per workflow section.

![The details page of a failed payment run: header, step graph and the chargeCard error in the step panel.](../images/details-graph.png)

### Timeline

Steps: [Inspect duration with Timeline](../user-guide/08-inspect-timeline.md).

![The Timeline tab with group rows and the Expand groups and Collapse groups buttons.](../images/timeline.png)

The **Timeline** tab draws the steps of the run on a time axis, one row per
step, oldest first, with offsets from the start of the run (`+1m 30s`):

- activities and child workflows: a light bar for the time the step waited
  for a worker (scheduled to started, including earlier attempts and retry
  backoff for a retried activity) and a solid bar for the time it
  ran (started to closed). The label counts retries (`2 retries`).
- colors follow the status like the graph: failed and timed-out steps are
  red. Timers and waits are dashed. Signals, updates and the end of the run
  are points.
- the first row is the whole run. For a running workflow, open steps reach
  to now (a vertical line) and grow while the page refreshes.
- the steps of an event group sit under a row with the group's bar. Groups
  can be expanded and collapsed one at a time, or all at once (**Expand
  groups**, **Collapse groups**). See [Event groups](#event-groups).
- zooming, panning, hovering and opening a step: see
  [Inspect duration with Timeline](../user-guide/08-inspect-timeline.md).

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
B started after A ended (by event ID). Steps whose time ranges overlap, like
activities scheduled together, become parallel branches. A running workflow
with nothing open gets a **Waiting** step. Its text comes from a search
attribute whose name ends with `Pending` and whose value is true, for example
`ApprovalPending` gives "Waiting for approval". Without one, it says "Waiting
for an external event (signal or update)". The history does not tell which
signal or update handler the workflow waits for.

Limits: Temporal records only the last attempt of an activity and the
failure of the attempt before it, so earlier attempts are not listed.
Updates rejected by a validator are not written to the history. The backend
reads at most 5000 events per run for the graph and for the records of model
calls (`GET .../llm-calls/:eventId`). The graph of a longer history shows its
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
new links to the run it continued as. An operation that finds no run reloads
the page. An address with only the workflow ID
(`…/namespaces/:namespace/workflows/:workflowId`, for example a link to a
child workflow that has not started yet) opens the run list of the ID. With
one run, that run opens in its place. With several, they are listed, the
latest first. In the entity tab, the list has only the runs that are the
entity's workflows (not their child workflows).

Workflow lists keep their filters, page and page size in the URL
(`?status=Running&page=2&pageSize=50`), so the browser's back button and the
**← Workflow executions** link of the details page return to the same page, at the
same scroll position. Temporal's page tokens are kept in the browser's
session storage. When they are gone (another tab), the list opens on the
first page and says so.

The details page keeps its tab and selected step in the URL
(`?tab=timeline&step=activity-11`), so a link to it opens the same view.
A tab or step the run does not have is ignored.

Workflow lists start with the status, then the workflow ID, the run ID, the
workflow type and the progress. The task queue, start time, duration and
entity follow where the list has them. **Show all runs** also lists the earlier runs of workflows that
continued as new. Without it, each execution chain shows its latest run.
A page size from the URL that is not one of the offered sizes
(`?pageSize=5`) is added to the **Per page** choices.

Workflow lists show a progress column (done steps and the current step or
failure). It is loaded for the rows on screen only, with at most four
requests at a time. The backend reads at most 1000 events per run for it and
keeps the progress of closed runs in memory.

<a id="llm-steps"></a>

## Model calls and tool calls

> **Experimental.** The shape of the data changes before the first stable release. Install `@kwkevinchan/backstage-plugin-temporal-backend-module-llm` in the backend and `@kwkevinchan/backstage-plugin-temporal-module-llm` in the app.

Steps: [Inspect AI model and tool calls](../user-guide/13-inspect-llm-calls.md).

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

| Step graph                                                                                                                                                                          | LLM panel                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ![A step graph of a Vercel AI SDK model-call run: fake-reasoner boxes with token counts, and tool calls (search, glossary, read_file) linked beside them.](../images/llm-graph.png) | ![The LLM panel of a model call: input, expanded thinking, output, tool calls and token usage.](../images/llm-panel.png) |

What the plugin shows:

- the graph draws a model call as a larger box with the model, the input and
  output tokens, the duration and the number of tools. Its title is the step's
  summary (the `summary` option of the integrations, for example
  `languageModel.summary` or `modelParams.summary`), else the model. The tool calls it asked for are
  smaller boxes with the tool name, joined to it by dashed arrows, so an
  agent loop reads as model call, tools, model call. Retries of a tool show
  on its box.
- selecting a model call opens the LLM panel: **Input** (system
  instructions and messages as a chat, long texts collapsed),
  **Thinking** (collapsed), **Output**, **Tool calls** (name, arguments, response,
  status, and a button to the step of the tool), **Usage** (input, output,
  reasoning, cached and cache write tokens, duration) and **Details** (the
  response ID, the call parameters such as the temperature, and the tool
  definitions sent to the model). **Input** displays at most 50,000
  characters per text and 200 messages, message parts, or tool calls, with a
  note and a copy button for the rest. The header names the model, the finish
  reason and the framework (`vercel-ai-sdk` or `openai-agents`). Every
  section has a copy button. **Raw JSON** shows the input and result the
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
in parallel cannot be told apart. They are paired in the order the steps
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
  The streamed calls show their result. The stream itself
  (`__temporal_workflow_stream_publish` signals) stays a list of signals.
- the provider is not in the history of either integration, so it is not
  shown.

## Event groups

Steps: [Inspect loops and groups (Event Groups)](../user-guide/09-inspect-event-groups.md).

> **Experimental.** Event Groups are an experimental feature of Temporal
> and may change; so may the data below. Nothing needs to be turned on.

A workflow can put the commands it sends (activities, timers, child
workflows, local activities) into
[event groups](https://github.com/temporalio/sdk-typescript/blob/main/packages/workflow/src/event-groups.ts),
for example one group for a loop and one for each of its rounds. Temporal
records the groups of each command on its event (`eventGroupMarkers`), and
the Temporal Web UI filters the history by them. The backend reads them
into the graph (`GET .../graph`). The worker does not change for the
plugin.

This needs Temporal server 1.32 or later and an SDK that writes Event
Groups (TypeScript SDK 1.23 or later). With older versions the plugin works
as before, without groups.

![A step graph with a loop of three stacked child groups; in round 2 a hint signal group with notify sits inside the round frame, under the main steps.](../images/event-groups.png)

What the graph response has:

- `eventGroups`: each group of the run, in the order it started, with its
  key, name, steps (`nodeIds`), parent and child groups, status, start and
  end, and the tokens of its model calls. Keys use `label:<id>`,
  `event:<event ID>` for a signal handler's commands, or
  `update:<update ID>` for an update handler's commands, matching the
  Temporal UI `groups` parameter.
- `groups` on each step: the keys of its groups, outer groups first.

The steps of a group can include internal steps (for example a memo
upsert or a cancel request to another workflow). The frontend decides
which to show. A group is Running while a step of it is open, Failed when
a step failed, Canceled when a step was canceled, else Completed. Once the
run has ended, a group with a step left open (an activity abandoned by a
timeout or a termination, a timer that had not fired) is Failed when a
step of it failed or the run failed, timed out or was terminated, else
Canceled, and it ends when the run ended. While the status of the run is
unknown, the status comes from the steps.

The name is the label of the group, cut like the summary of a step to its
first line and trimmed, or its ID if there is no label. A signal handler's
group is `<signal name> (<event ID>)`, and an update handler's is
`<update name> (<update ID>)`, as in the Temporal UI. A payload codec
encodes the label (not the ID): the backend cannot read it, so the group is
named by its ID and marked `labelUnreadable`.

Temporal records no parent of a group: the events list the groups of a
step as one flat list, outer groups first. The backend infers the nesting.
A group is inside another when every step of it is also in the other one
and the other one comes first in the groups of each of these steps. Of
several such groups, the innermost one is the parent. So:

- two groups whose steps overlap without one containing the other (for
  example two tags on some of the same steps) have no parent.
- two groups on the same steps nest in the order of the list.
- a group that a workflow puts on a single step inside another group reads
  as nested in it, since the history looks the same.

Commands of a signal or update handler carry only the handler's group, not
the group the workflow was in at that time. A child workflow's step has
the groups of the parent's event. The child's own history has only its own
groups. Groups do not continue across continue-as-new: each run has its
own, and the continued-as-new event counts in the group it was called in.
The groups, their names and their tokens are shown to anyone who may read
the workflow. A run has at most 1000 groups and a step 32. More are left
out (`eventGroupsTruncated`).

On the workflow page:

- **Graph.** Each group is a box around its steps, inside the box of the
  group it is in, up to five groups deep (a group deeper inside is a label,
  see "Where a box cannot be drawn"). The title bar has the name,
  `×3` when three groups are directly inside, the status (in the colors of
  the steps), the duration (the time so far while it runs) and the tokens
  of its model calls. A narrow frame shows the name and the status, and the
  rest in its tooltip. A signal or update group has a dashed border, a mail
  or edit icon and a button that selects the signal or update that started
  it. A lock next to the name says that the label could not be read.
  Internal steps are left out. A group without a step shown has no box.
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
  Event Groups tab in a small square. The borders, titles and indents say
  the same without it. The borders of collapsed boxes keep the color of
  their status.
- **Expand and collapse.** The arrow in the title bar collapses a group
  into one box with the same facts and its number of steps. Pressing the
  box expands it. Collapsing a group hides the groups inside it. At first
  the outermost groups are expanded. When one group holds several groups
  (such as the rounds of a loop), only the running one is expanded. If none
  is running, only the last failed one is expanded. The others appear as a
  row of collapsed boxes. Groups four deep start collapsed. A step picked in another tab or in the step panel opens
  its groups.
- **Large runs.** The open frames hold at most 300 boxes (steps and
  collapsed groups directly in them) for the groups the user expanded,
  which come first, and 200 with the groups that open by default. So
  expanding a group can collapse another group that was open by default,
  and as a running workflow grows, open groups can collapse or turn into
  labels. A group the user expands without room stays collapsed and a line
  above the graph says why. Only collapsing a group the user expanded makes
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
  gets the box. The other one is shown as a label on the top edge of its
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

Steps: [View YAML workflow definitions and run status (Zigflow)](../user-guide/15-view-yaml-definition.md).

Workflows written in YAML (CNCF Serverless Workflow DSL 1.0, as
[Zigflow](https://github.com/zigflow/zigflow) runs it on Temporal) can show
their definition on a **Definition** tab of their `TemporalWorkflow` entity:
the YAML next to its graph, with a run laid over it. The tab is not part of
this plugin. It comes in two separate packages, so apps without Zigflow do
not carry it:

| Package                                                         | Adds                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| `@kwkevinchan/backstage-plugin-temporal-module-zigflow`         | The Definition tab (frontend, both frontend systems)               |
| `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow` | The route that reads the definition files (module of this backend) |

Setup, the `spec.definition` field of the entity and the configuration
(`temporal.definitions`) are in the
[Zigflow package README](../../plugins/temporal-module-zigflow/README.md).

| Definition tab: YAML and graph                      | A run on top of the graph                                       |
| --------------------------------------------------- | --------------------------------------------------------------- |
| ![YAML next to its graph](../images/definition.png) | ![A run laid over the definition](../images/definition-run.png) |

## Payloads the plugin cannot decode

Steps: [When data is missing](../user-guide/16-troubleshoot-missing-data.md).

The backend has no codec and never holds decryption keys. Without a Codec Server
configured, a payload that is not JSON shows what kind of payload it is, its
encoding and size, and its other metadata. When `temporal.codec.endpoint` is
configured, the browser lazily fetches raw payloads on demand (or reads inline
`raw` payloads on query and update results) and sends them directly to your
Codec Server. See
[Payload decoding (Codec Server)](configuration.md#payload-decoding-codec-server).
The kind comes from the `encoding` of the payload:

| Kind            | Encoding                                              | What the page says                                                            |
| --------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| Encrypted       | `binary/encrypted`                                    | Encrypted by a payload codec, with the key ID (`encryption-key-id`) if given. |
| Binary data     | `binary/plain`                                        | Not text, so only the size is shown.                                          |
| Protobuf binary | `binary/protobuf`                                     | The message type (`messageType`); reading it needs the protobuf schema.       |
| Invalid JSON    | `json/plain` or `json/protobuf`, with invalid content | The content is not valid JSON.                                                |
| Custom encoding | any other encoding                                    | Encoded by a payload codec or a custom data converter.                        |

Known limits:

- Without `temporal.codec.endpoint`, encrypted payloads cannot be read. Even
  with a Codec Server configured, decoding happens only in the browser for step
  inputs/outputs and query/update results (not in the backend, and not for
  search attributes or memos).
- "Encrypted" is recognized by convention (`binary/encrypted` is the
  encoding of the Temporal encryption samples). A codec that uses another
  encoding name is shown as a custom encoding.
- If you use a payload codec, the signals, updates and workflow starts sent
  from the page carry plain JSON, because the backend has no codec. Their
  input stays in plain text in the history.

## Schedules

Steps: [Manage Schedules](../user-guide/12-manage-schedules.md).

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
(`temporal.workflow.list` without conditions). An entity's list needs
`temporal.workflow.read` on the entity. At most the first 500 schedules of a
namespace are read, and the list of an entity describes at most 100 of the
schedules whose task queue decides (the list is then marked `truncated`). A schedule whose memo or arguments cannot be decoded
(an encoding the default converter does not know, such as encryption or
compression by a codec) is listed and operated like any other.

## Templates (Scaffolder)

Steps: [Start a workflow from a Software Template (Scaffolder)](../user-guide/14-start-from-template.md).

Software templates can start workflows, wait for them and send them signals
or updates with the actions of
[`@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal`](../../plugins/scaffolder-backend-module-temporal),
and let the user pick a workflow with the `TemporalWorkflowPicker` field of
[`@kwkevinchan/backstage-plugin-scaffolder-module-temporal`](../../plugins/scaffolder-module-temporal).
The actions run as the user who runs the template, through the plugin's own
routes, so the same permissions and audit records apply. `start`, `signal` and
`update` refuse a task that does not run as a user (for example one started with a
static token) unless `temporal.scaffolder.allowServiceWrites` is `true`, since
the permission framework does not apply the policy to service principals.
`wait` only reads and accepts any initiator. Other plugins can
do the same from the frontend with `temporalApiRef`.
